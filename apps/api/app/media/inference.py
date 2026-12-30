"""Server-side media inference, pose detection adapters, and POST-20 2D geometry."""

from __future__ import annotations

import math
import os
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from threading import Lock
from typing import Literal, Protocol

from PIL import Image, ImageFilter, ImageOps, ImageStat, UnidentifiedImageError

from app.media.contracts import AssessmentView, ImageQualityMetrics, ImageQualityStatus
from app.media.job_contracts import MediaFrameResult, MediaMeasurement, MediaSize
from app.media.quality import evaluate_image_quality

MIN_LANDMARK_VISIBILITY = 0.60
WARN_LANDMARK_VISIBILITY = 0.72
EDGE_MARGIN = 0.04
GEOMETRY_EPS = 1e-6

FULL_BODY_GEOMETRY_VERSION = "posterys-full-body-2d/0.1.0"

# MediaPipe Pose 33-point landmark indices.
NOSE = 0
LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12
LEFT_ELBOW = 13
RIGHT_ELBOW = 14
LEFT_WRIST = 15
RIGHT_WRIST = 16
LEFT_HIP = 23
RIGHT_HIP = 24
LEFT_KNEE = 25
RIGHT_KNEE = 26
LEFT_ANKLE = 27
RIGHT_ANKLE = 28
LEFT_HEEL = 29
RIGHT_HEEL = 30
LEFT_FOOT_INDEX = 31
RIGHT_FOOT_INDEX = 32

FRONT_METRIC_KEYS = (
    "shoulderTilt",
    "pelvicTilt",
    "torsoLean",
    "leftElbow",
    "rightElbow",
)
SIDE_METRIC_KEYS = (
    "leftElbow",
    "rightElbow",
    "leftKnee",
    "rightKnee",
    "leftFootPitch",
    "rightFootPitch",
)

QUALITY_SEVERITY = {
    ImageQualityStatus.USABLE: 0,
    ImageQualityStatus.DEGRADED: 1,
    ImageQualityStatus.UNUSABLE: 2,
}


class InferenceRuntimeError(RuntimeError):
    """Controlled inference failure with a safe public code and message."""

    def __init__(self, code: str, public_message: str) -> None:
        super().__init__(public_message)
        self.code = code
        self.public_message = public_message


@dataclass(frozen=True)
class PoseLandmark:
    x: float
    y: float
    z: float
    visibility: float


@dataclass(frozen=True)
class PoseDetection:
    status: Literal["detected", "no_pose", "unavailable"]
    landmarks: tuple[PoseLandmark, ...] = ()
    reason: str | None = None


class PoseDetector(Protocol):
    @property
    def runtime_version(self) -> str: ...

    def detect(self, image: Image.Image) -> PoseDetection: ...

    def close(self) -> None: ...


class UnavailablePoseDetector:
    """Honest fallback when no server-side pose model runtime/asset is configured."""

    def __init__(self, reason: str = "SERVER_POSE_MODEL_UNAVAILABLE") -> None:
        self._reason = reason

    @property
    def runtime_version(self) -> str:
        return "quality-only/0.1.0"

    def detect(self, _image: Image.Image) -> PoseDetection:
        return PoseDetection(status="unavailable", landmarks=(), reason=self._reason)

    def close(self) -> None:
        return None


class MediaPipePoseDetector:
    """Server-side MediaPipe Tasks Vision PoseLandmarker adapter."""

    def __init__(self, model_path: Path) -> None:
        if not model_path.is_file():
            raise FileNotFoundError(f"Pose model file not found: {model_path}")

        import mediapipe as mp
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision as mp_vision

        self._mp = mp
        self._lock = Lock()
        options = mp_vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
            running_mode=mp_vision.RunningMode.IMAGE,
            num_poses=1,
            min_pose_detection_confidence=0.5,
            min_pose_presence_confidence=0.5,
        )
        self._landmarker = mp_vision.PoseLandmarker.create_from_options(options)
        self._version = f"mediapipe-pose-landmarker/{getattr(mp, '__version__', 'unknown')}"

    @property
    def runtime_version(self) -> str:
        return self._version

    def detect(self, image: Image.Image) -> PoseDetection:
        try:
            import numpy as np

            rgb = image.convert("RGB")
            array = np.asarray(rgb, dtype=np.uint8)
            mp_image = self._mp.Image(image_format=self._mp.ImageFormat.SRGB, data=array)
            with self._lock:
                result = self._landmarker.detect(mp_image)
        except Exception as error:
            raise InferenceRuntimeError(
                "INFERENCE_RUNTIME_FAILED",
                "Server-side pose inference failed while evaluating a frame.",
            ) from error

        if not result.pose_landmarks:
            return PoseDetection(status="no_pose", landmarks=())

        raw_landmarks = result.pose_landmarks[0]
        landmarks = tuple(
            PoseLandmark(
                x=float(lm.x),
                y=float(lm.y),
                z=float(lm.z),
                visibility=float(getattr(lm, "visibility", 0.0) or 0.0),
            )
            for lm in raw_landmarks
        )
        return PoseDetection(status="detected", landmarks=landmarks)

    def close(self) -> None:
        with self._lock:
            close_fn = getattr(self._landmarker, "close", None)
            if callable(close_fn):
                close_fn()


def _default_model_candidates() -> list[Path]:
    candidates: list[Path] = []
    env_path = os.environ.get("POSTERYS_POSE_MODEL_PATH", "").strip()
    if env_path:
        candidates.append(Path(env_path))
    repo_root = Path(__file__).resolve().parents[4]
    candidates.append(repo_root / "apps/client/public/mediapipe/pose_landmarker_lite.task")
    return candidates


def create_default_pose_detector() -> PoseDetector:
    """Resolve the configured server-side pose detector without fabricating landmarks."""
    backend = os.environ.get("POSTERYS_INFERENCE_BACKEND", "auto").strip().lower()
    if backend == "unavailable":
        return UnavailablePoseDetector()

    if backend not in {"auto", "mediapipe"}:
        raise ValueError(f"Unsupported POSTERYS_INFERENCE_BACKEND: {backend}")

    model_path = next((path for path in _default_model_candidates() if path.is_file()), None)
    if model_path is None:
        if backend == "mediapipe":
            raise RuntimeError(
                "POSTERYS_INFERENCE_BACKEND=mediapipe requires POSTERYS_POSE_MODEL_PATH "
                "or apps/client/public/mediapipe/pose_landmarker_lite.task."
            )
        return UnavailablePoseDetector()

    try:
        return MediaPipePoseDetector(model_path)
    except ImportError:
        if backend == "mediapipe":
            raise
        return UnavailablePoseDetector()


def _worst_quality(a: ImageQualityStatus, b: ImageQualityStatus) -> ImageQualityStatus:
    return a if QUALITY_SEVERITY[a] >= QUALITY_SEVERITY[b] else b


def _dedupe_reasons(reasons: list[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for reason in reasons:
        if reason and reason not in seen:
            seen.add(reason)
            ordered.append(reason)
    return ordered


def _is_finite_landmark(landmark: PoseLandmark | None) -> bool:
    return (
        landmark is not None
        and math.isfinite(landmark.x)
        and math.isfinite(landmark.y)
        and math.isfinite(landmark.visibility)
    )


def _landmark_in_bounds(landmark: PoseLandmark) -> bool:
    return 0.0 <= landmark.x <= 1.0 and 0.0 <= landmark.y <= 1.0


def _landmark_near_edge(landmark: PoseLandmark) -> bool:
    return (
        landmark.x < EDGE_MARGIN
        or landmark.x > 1.0 - EDGE_MARGIN
        or landmark.y < EDGE_MARGIN
        or landmark.y > 1.0 - EDGE_MARGIN
    )


def _get_landmark(landmarks: tuple[PoseLandmark, ...], index: int) -> PoseLandmark | None:
    if 0 <= index < len(landmarks):
        return landmarks[index]
    return None


def _evaluate_pose_quality(
    landmarks: tuple[PoseLandmark, ...],
    view: AssessmentView,
) -> tuple[ImageQualityStatus, list[str]]:
    """Coordinated POST-19 server-side pose visibility, coverage, and orientation checks."""
    reasons: list[str] = []
    status = ImageQualityStatus.USABLE

    nose = _get_landmark(landmarks, NOSE)
    left_shoulder = _get_landmark(landmarks, LEFT_SHOULDER)
    right_shoulder = _get_landmark(landmarks, RIGHT_SHOULDER)
    left_hip = _get_landmark(landmarks, LEFT_HIP)
    right_hip = _get_landmark(landmarks, RIGHT_HIP)

    if view == AssessmentView.FRONT:
        required = [nose, left_shoulder, right_shoulder]
        if any(
            not _is_finite_landmark(lm) or lm.visibility < MIN_LANDMARK_VISIBILITY
            for lm in required
        ):
            reasons.append("REQUIRED_LANDMARKS_OCCLUDED")
            status = _worst_quality(status, ImageQualityStatus.UNUSABLE)
        else:
            valid_required = [lm for lm in required if lm is not None]
            if any(lm.visibility < WARN_LANDMARK_VISIBILITY for lm in valid_required):
                reasons.append("LOW_LANDMARK_CONFIDENCE")
                status = _worst_quality(status, ImageQualityStatus.DEGRADED)
            if any(not _landmark_in_bounds(lm) for lm in valid_required):
                reasons.append("SUBJECT_CLIPPED")
                status = _worst_quality(status, ImageQualityStatus.UNUSABLE)
            elif any(_landmark_near_edge(lm) for lm in valid_required):
                reasons.append("NEAR_FRAME_EDGE")
                status = _worst_quality(status, ImageQualityStatus.DEGRADED)

            assert nose is not None and left_shoulder is not None and right_shoulder is not None
            shoulder_mid_y = (left_shoulder.y + right_shoulder.y) / 2.0
            if nose.y >= shoulder_mid_y:
                reasons.append("CAMERA_ANGLE_INVERTED")
                status = _worst_quality(status, ImageQualityStatus.UNUSABLE)

        lower_indices = (LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE, LEFT_ANKLE, RIGHT_ANKLE)
        lower_ok = all(
            (lm := _get_landmark(landmarks, idx)) is not None
            and _is_finite_landmark(lm)
            and lm.visibility >= MIN_LANDMARK_VISIBILITY
            and _landmark_in_bounds(lm)
            for idx in lower_indices
        )
        if not lower_ok:
            reasons.append("FULL_BODY_NOT_IN_FRAME")
            status = _worst_quality(status, ImageQualityStatus.DEGRADED)
    else:
        # Side view: require nose and at least one visible shoulder + hip pair.
        visible_shoulders = [
            lm
            for lm in (left_shoulder, right_shoulder)
            if _is_finite_landmark(lm) and lm is not None and lm.visibility >= MIN_LANDMARK_VISIBILITY
        ]
        visible_hips = [
            lm
            for lm in (left_hip, right_hip)
            if _is_finite_landmark(lm) and lm is not None and lm.visibility >= MIN_LANDMARK_VISIBILITY
        ]
        if (
            not _is_finite_landmark(nose)
            or nose is None
            or nose.visibility < MIN_LANDMARK_VISIBILITY
            or not visible_shoulders
            or not visible_hips
        ):
            reasons.append("REQUIRED_LANDMARKS_OCCLUDED")
            status = _worst_quality(status, ImageQualityStatus.UNUSABLE)
        else:
            best_shoulder = max(visible_shoulders, key=lambda lm: lm.visibility)
            best_hip = max(visible_hips, key=lambda lm: lm.visibility)
            key_points = [nose, best_shoulder, best_hip]
            if any(lm.visibility < WARN_LANDMARK_VISIBILITY for lm in key_points):
                reasons.append("LOW_LANDMARK_CONFIDENCE")
                status = _worst_quality(status, ImageQualityStatus.DEGRADED)
            if any(not _landmark_in_bounds(lm) for lm in key_points):
                reasons.append("SUBJECT_CLIPPED")
                status = _worst_quality(status, ImageQualityStatus.UNUSABLE)
            elif any(_landmark_near_edge(lm) for lm in key_points):
                reasons.append("NEAR_FRAME_EDGE")
                status = _worst_quality(status, ImageQualityStatus.DEGRADED)
            if nose.y >= best_shoulder.y:
                reasons.append("CAMERA_ANGLE_INVERTED")
                status = _worst_quality(status, ImageQualityStatus.UNUSABLE)

        left_leg_ok = all(
            (lm := _get_landmark(landmarks, idx)) is not None
            and _is_finite_landmark(lm)
            and lm.visibility >= MIN_LANDMARK_VISIBILITY
            and _landmark_in_bounds(lm)
            for idx in (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE)
        )
        right_leg_ok = all(
            (lm := _get_landmark(landmarks, idx)) is not None
            and _is_finite_landmark(lm)
            and lm.visibility >= MIN_LANDMARK_VISIBILITY
            and _landmark_in_bounds(lm)
            for idx in (RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE)
        )
        if not (left_leg_ok or right_leg_ok):
            reasons.append("FULL_BODY_NOT_IN_FRAME")
            status = _worst_quality(status, ImageQualityStatus.DEGRADED)

    return status, reasons


def _clean_number(value: float) -> float:
    rounded = round(value, 2)
    return 0.0 if rounded == 0.0 else rounded


def _line_tilt(a: tuple[float, float], b: tuple[float, float]) -> float | None:
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    if math.hypot(dx, dy) < GEOMETRY_EPS:
        return None
    angle = math.degrees(math.atan2(dy, dx))
    return ((angle + 90.0) % 180.0) - 90.0


def _joint_angle(
    a: tuple[float, float],
    joint: tuple[float, float],
    b: tuple[float, float],
) -> float | None:
    ux, uy = a[0] - joint[0], a[1] - joint[1]
    vx, vy = b[0] - joint[0], b[1] - joint[1]
    denom = math.hypot(ux, uy) * math.hypot(vx, vy)
    if denom < GEOMETRY_EPS:
        return None
    cosine = max(-1.0, min(1.0, (ux * vx + uy * vy) / denom))
    return math.degrees(math.acos(cosine))


def _torso_lean(
    ls: tuple[float, float],
    rs: tuple[float, float],
    lh: tuple[float, float],
    rh: tuple[float, float],
) -> float | None:
    sx, sy = (ls[0] + rs[0]) / 2.0, (ls[1] + rs[1]) / 2.0
    hx, hy = (lh[0] + rh[0]) / 2.0, (lh[1] + rh[1]) / 2.0
    dx = sx - hx
    dy = hy - sy
    if math.hypot(dx, dy) < GEOMETRY_EPS:
        return None
    return math.degrees(math.atan2(dx, dy))


def _foot_pitch(heel: tuple[float, float], toe: tuple[float, float]) -> float | None:
    tilt = _line_tilt(heel, toe)
    return None if tilt is None else abs(tilt)


def _unavailable_measurements(view: AssessmentView) -> list[MediaMeasurement]:
    keys = FRONT_METRIC_KEYS if view == AssessmentView.FRONT else SIDE_METRIC_KEYS
    return [
        MediaMeasurement(key=key, unit="deg", available=False, value=None)
        for key in keys
    ]


def analyze_full_body_landmarks(
    landmarks: tuple[PoseLandmark, ...],
    image_size: MediaSize,
    view: AssessmentView,
    min_visibility: float = MIN_LANDMARK_VISIBILITY,
) -> list[MediaMeasurement]:
    """Compute POST-20 2D image-plane angles for view-applicable full-body metrics."""
    width = float(image_size.width)
    height = float(image_size.height)

    def point(index: int) -> tuple[float, float] | None:
        lm = _get_landmark(landmarks, index)
        if (
            lm is None
            or not _is_finite_landmark(lm)
            or lm.visibility < min_visibility
            or not _landmark_in_bounds(lm)
        ):
            return None
        return (lm.x * width, lm.y * height)

    def measure(key: str, indices: tuple[int, ...], calculator) -> MediaMeasurement:
        pts = [point(idx) for idx in indices]
        if any(pt is None for pt in pts):
            return MediaMeasurement(key=key, unit="deg", available=False, value=None)
        value = calculator(*pts)
        if value is None or not math.isfinite(value):
            return MediaMeasurement(key=key, unit="deg", available=False, value=None)
        return MediaMeasurement(
            key=key,
            unit="deg",
            available=True,
            value=_clean_number(value),
        )

    if view == AssessmentView.FRONT:
        return [
            measure("shoulderTilt", (LEFT_SHOULDER, RIGHT_SHOULDER), _line_tilt),
            measure("pelvicTilt", (LEFT_HIP, RIGHT_HIP), _line_tilt),
            measure("torsoLean", (LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_HIP, RIGHT_HIP), _torso_lean),
            measure("leftElbow", (LEFT_SHOULDER, LEFT_ELBOW, LEFT_WRIST), _joint_angle),
            measure("rightElbow", (RIGHT_SHOULDER, RIGHT_ELBOW, RIGHT_WRIST), _joint_angle),
        ]

    return [
        measure("leftElbow", (LEFT_SHOULDER, LEFT_ELBOW, LEFT_WRIST), _joint_angle),
        measure("rightElbow", (RIGHT_SHOULDER, RIGHT_ELBOW, RIGHT_WRIST), _joint_angle),
        measure("leftKnee", (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE), _joint_angle),
        measure("rightKnee", (RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE), _joint_angle),
        measure("leftFootPitch", (LEFT_HEEL, LEFT_FOOT_INDEX), _foot_pitch),
        measure("rightFootPitch", (RIGHT_HEEL, RIGHT_FOOT_INDEX), _foot_pitch),
    ]


def _measure_image_quality(image: Image.Image) -> ImageQualityMetrics:
    gray = image.convert("L")
    stats = ImageStat.Stat(gray)
    edge_stats = ImageStat.Stat(gray.filter(ImageFilter.FIND_EDGES))
    width, height = image.size
    return ImageQualityMetrics(
        width=width,
        height=height,
        mean_brightness=float(stats.mean[0]),
        contrast_std_dev=float(stats.stddev[0]),
        edge_std_dev=float(edge_stats.stddev[0]),
    )


class MediaInferenceEngine:
    """Runs frame decoding, quality gating, pose inference, and POST-20 metric extraction."""

    def __init__(self, detector: PoseDetector | None = None) -> None:
        self._detector = detector or create_default_pose_detector()

    @property
    def pipeline_version(self) -> str:
        return f"posterys-media-inference/0.1.0+{self._detector.runtime_version}+{FULL_BODY_GEOMETRY_VERSION}"

    def close(self) -> None:
        self._detector.close()

    def analyze_frame(
        self,
        *,
        data: bytes,
        index: int,
        timestamp_ms: float,
        expected_size: MediaSize,
        view: AssessmentView,
        apply_exif_orientation: bool = False,
    ) -> MediaFrameResult:
        try:
            with Image.open(BytesIO(data)) as raw_image:
                image = (
                    ImageOps.exif_transpose(raw_image)
                    if apply_exif_orientation
                    else raw_image
                )
                image = image.convert("RGB")
                metrics = _measure_image_quality(image)
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError) as error:
            raise InferenceRuntimeError(
                "FRAME_DECODE_FAILED",
                "One or more uploaded frames could not be decoded during processing.",
            ) from error

        image_quality = evaluate_image_quality(metrics)
        base_reasons = [
            reason
            for reason in image_quality.reasons
            if reason != "PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER"
        ]

        # Do not emit pose measurements for frames that already fail basic image quality.
        if image_quality.image_status == ImageQualityStatus.UNUSABLE:
            return MediaFrameResult(
                index=index,
                timestampMs=timestamp_ms,
                imageSize=expected_size,
                quality=ImageQualityStatus.UNUSABLE,
                measurements=_unavailable_measurements(view),
                reasons=_dedupe_reasons(base_reasons),
            )

        detection = self._detector.detect(image)

        if detection.status == "unavailable":
            reasons = base_reasons + ["PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER"]
            if detection.reason:
                reasons.append(detection.reason)
            return MediaFrameResult(
                index=index,
                timestampMs=timestamp_ms,
                imageSize=expected_size,
                quality=image_quality.image_status,
                measurements=_unavailable_measurements(view),
                reasons=_dedupe_reasons(reasons),
            )

        if detection.status == "no_pose":
            reasons = base_reasons + ["NO_PERSON_DETECTED"]
            return MediaFrameResult(
                index=index,
                timestampMs=timestamp_ms,
                imageSize=expected_size,
                quality=ImageQualityStatus.UNUSABLE,
                measurements=_unavailable_measurements(view),
                reasons=_dedupe_reasons(reasons),
            )

        pose_quality, pose_reasons = _evaluate_pose_quality(detection.landmarks, view)
        combined_quality = _worst_quality(image_quality.image_status, pose_quality)
        reasons = _dedupe_reasons(base_reasons + pose_reasons)

        if combined_quality == ImageQualityStatus.UNUSABLE:
            measurements = _unavailable_measurements(view)
        else:
            measurements = analyze_full_body_landmarks(
                detection.landmarks,
                image_size=expected_size,
                view=view,
            )
            if not any(m.available for m in measurements):
                reasons = _dedupe_reasons(reasons + ["REQUIRED_LANDMARKS_MISSING"])

        return MediaFrameResult(
            index=index,
            timestampMs=timestamp_ms,
            imageSize=expected_size,
            quality=combined_quality,
            measurements=measurements,
            reasons=reasons,
        )
