"""Unit tests for server-side media inference, POST-19 quality gating, and POST-20 2D geometry."""

from __future__ import annotations

from io import BytesIO

import pytest
from PIL import Image, ImageDraw

from app.media.contracts import AssessmentView, ImageQualityStatus
from app.media.inference import (
    InferenceRuntimeError,
    MediaInferenceEngine,
    PoseDetection,
    PoseLandmark,
    UnavailablePoseDetector,
    analyze_full_body_landmarks,
)
from app.media.job_contracts import MediaSize


def _make_jpeg(width: int, height: int, background: int = 90, stripe: int | None = 180) -> bytes:
    image = Image.new("RGB", (width, height), (background, background, background))
    if stripe is not None:
        draw = ImageDraw.Draw(image)
        for x in range(0, width, 16):
            draw.rectangle([x, 0, x + 7, height], fill=(stripe, stripe, stripe))
    buf = BytesIO()
    image.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _make_full_body_landmarks(overrides: dict[int, PoseLandmark] | None = None) -> tuple[PoseLandmark, ...]:
    """Create a 33-point neutral standing pose inside [0, 1] with high visibility."""
    points: list[PoseLandmark] = [
        PoseLandmark(x=0.5, y=0.5, z=0.0, visibility=0.95) for _ in range(33)
    ]
    defaults = {
        0: PoseLandmark(0.50, 0.15, 0.0, 0.95),  # nose
        11: PoseLandmark(0.40, 0.30, 0.0, 0.95),  # left shoulder
        12: PoseLandmark(0.60, 0.30, 0.0, 0.95),  # right shoulder
        13: PoseLandmark(0.40, 0.45, 0.0, 0.95),  # left elbow
        14: PoseLandmark(0.60, 0.45, 0.0, 0.95),  # right elbow
        15: PoseLandmark(0.40, 0.60, 0.0, 0.95),  # left wrist (straight arm = 180 deg)
        16: PoseLandmark(0.75, 0.45, 0.0, 0.95),  # right wrist (right-angle arm)
        23: PoseLandmark(0.42, 0.58, 0.0, 0.95),  # left hip
        24: PoseLandmark(0.58, 0.58, 0.0, 0.95),  # right hip
        25: PoseLandmark(0.42, 0.76, 0.0, 0.95),  # left knee
        26: PoseLandmark(0.58, 0.76, 0.0, 0.95),  # right knee
        27: PoseLandmark(0.42, 0.92, 0.0, 0.95),  # left ankle (straight leg = 180 deg)
        28: PoseLandmark(0.58, 0.92, 0.0, 0.95),  # right ankle
        29: PoseLandmark(0.40, 0.94, 0.0, 0.95),  # left heel
        30: PoseLandmark(0.56, 0.94, 0.0, 0.95),  # right heel
        31: PoseLandmark(0.48, 0.94, 0.0, 0.95),  # left foot index (flat = 0 deg)
        32: PoseLandmark(0.64, 0.94, 0.0, 0.95),  # right foot index
    }
    for idx, lm in defaults.items():
        points[idx] = lm
    if overrides:
        for idx, lm in overrides.items():
            points[idx] = lm
    return tuple(points)


class StubPoseDetector:
    def __init__(self, detection: PoseDetection) -> None:
        self._detection = detection

    @property
    def runtime_version(self) -> str:
        return "stub-pose/1.0.0"

    def detect(self, _image: Image.Image) -> PoseDetection:
        return self._detection

    def close(self) -> None:
        return None


def test_full_body_front_view_geometry_and_aspect_ratio_correction():
    # On a 1000x1000 square image:
    # shoulders (400,300)->(600,300) => shoulderTilt = 0.0
    # hips (420,580)->(580,580) => pelvicTilt = 0.0
    # torso midpoint (500,300) over (500,580) => torsoLean = 0.0
    # leftElbow vertical straight => 180.0
    # rightElbow: (600,300)-(600,450)-(750,450) => 90.0 deg
    landmarks = _make_full_body_landmarks()
    measurements = analyze_full_body_landmarks(
        landmarks, MediaSize(width=1000, height=1000), AssessmentView.FRONT
    )
    by_key = {m.key: m for m in measurements}

    assert list(by_key) == ["shoulderTilt", "pelvicTilt", "torsoLean", "leftElbow", "rightElbow"]
    assert by_key["shoulderTilt"].available is True
    assert by_key["shoulderTilt"].value == 0.0
    assert by_key["pelvicTilt"].value == 0.0
    assert by_key["torsoLean"].value == 0.0
    assert by_key["leftElbow"].value == 180.0
    assert by_key["rightElbow"].value == 90.0

    # On a 1600x800 wide image, tilted right shoulder by +0.1 in x and +0.1 in y
    # => pixel dx = 160, dy = 80 => atan2(80, 160) ≈ 26.57 deg (aspect-ratio corrected!)
    tilted = _make_full_body_landmarks(
        {
            11: PoseLandmark(0.40, 0.30, 0.0, 0.95),
            12: PoseLandmark(0.50, 0.40, 0.0, 0.95),
        }
    )
    wide = {
        m.key: m
        for m in analyze_full_body_landmarks(
            tilted, MediaSize(width=1600, height=800), AssessmentView.FRONT
        )
    }
    assert wide["shoulderTilt"].available is True
    assert wide["shoulderTilt"].value == pytest.approx(26.57, abs=0.02)


def test_full_body_side_view_geometry_and_missing_landmarks():
    landmarks = _make_full_body_landmarks(
        {
            # Bend right knee to 90 degrees on 1000x1000: hip(580,580) -> knee(580,760) -> ankle(400,760)
            28: PoseLandmark(0.40, 0.76, 0.0, 0.95),
            # Hide left heel so leftFootPitch becomes unavailable (must be None, never 0!)
            29: PoseLandmark(0.40, 0.94, 0.0, 0.20),
        }
    )
    measurements = analyze_full_body_landmarks(
        landmarks, MediaSize(width=1000, height=1000), AssessmentView.SIDE
    )
    by_key = {m.key: m for m in measurements}

    assert list(by_key) == [
        "leftElbow",
        "rightElbow",
        "leftKnee",
        "rightKnee",
        "leftFootPitch",
        "rightFootPitch",
    ]
    assert by_key["leftKnee"].available is True
    assert by_key["leftKnee"].value == 180.0
    assert by_key["rightKnee"].available is True
    assert by_key["rightKnee"].value == 90.0
    assert by_key["leftFootPitch"].available is False
    assert by_key["leftFootPitch"].value is None
    assert by_key["rightFootPitch"].available is True
    assert by_key["rightFootPitch"].value == 0.0


def test_inference_engine_honest_unavailable_detector():
    engine = MediaInferenceEngine(detector=UnavailablePoseDetector())
    frame = engine.analyze_frame(
        data=_make_jpeg(640, 480),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert frame.quality == ImageQualityStatus.USABLE
    assert "SERVER_POSE_MODEL_UNAVAILABLE" in frame.reasons
    assert "PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER" in frame.reasons
    assert len(frame.measurements) == 5
    assert all(m.available is False and m.value is None for m in frame.measurements)


def test_inference_engine_usable_pose_and_quality_gating():
    usable_detector = StubPoseDetector(
        PoseDetection(status="detected", landmarks=_make_full_body_landmarks())
    )
    engine = MediaInferenceEngine(detector=usable_detector)
    frame = engine.analyze_frame(
        data=_make_jpeg(640, 480),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert frame.quality == ImageQualityStatus.USABLE
    assert frame.reasons == []
    assert all(m.available for m in frame.measurements)

    # Dark frame is blocked before reporting any measurements.
    dark_frame = engine.analyze_frame(
        data=_make_jpeg(640, 480, background=8, stripe=None),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert dark_frame.quality == ImageQualityStatus.UNUSABLE
    assert "TOO_DARK" in dark_frame.reasons
    assert all(m.available is False and m.value is None for m in dark_frame.measurements)

    # No person detected makes frame UNUSABLE with NO_PERSON_DETECTED.
    no_pose_engine = MediaInferenceEngine(detector=StubPoseDetector(PoseDetection(status="no_pose")))
    no_pose_frame = no_pose_engine.analyze_frame(
        data=_make_jpeg(640, 480),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert no_pose_frame.quality == ImageQualityStatus.UNUSABLE
    assert "NO_PERSON_DETECTED" in no_pose_frame.reasons
    assert all(m.available is False and m.value is None for m in no_pose_frame.measurements)

    # Missing lower body degrades quality to DEGRADED with FULL_BODY_NOT_IN_FRAME.
    upper_only = _make_full_body_landmarks({27: PoseLandmark(0.42, 0.92, 0.0, 0.1)})
    degraded_engine = MediaInferenceEngine(
        detector=StubPoseDetector(PoseDetection(status="detected", landmarks=upper_only))
    )
    degraded_frame = degraded_engine.analyze_frame(
        data=_make_jpeg(640, 480),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert degraded_frame.quality == ImageQualityStatus.DEGRADED
    assert "FULL_BODY_NOT_IN_FRAME" in degraded_frame.reasons
    assert any(m.available for m in degraded_frame.measurements)

    # Inverted orientation makes frame UNUSABLE and blocks measurements.
    inverted = _make_full_body_landmarks({0: PoseLandmark(0.50, 0.50, 0.0, 0.95)})
    inverted_engine = MediaInferenceEngine(
        detector=StubPoseDetector(PoseDetection(status="detected", landmarks=inverted))
    )
    inverted_frame = inverted_engine.analyze_frame(
        data=_make_jpeg(640, 480),
        index=0,
        timestamp_ms=0.0,
        expected_size=MediaSize(width=640, height=480),
        view=AssessmentView.FRONT,
    )
    assert inverted_frame.quality == ImageQualityStatus.UNUSABLE
    assert "CAMERA_ANGLE_INVERTED" in inverted_frame.reasons
    assert all(m.available is False and m.value is None for m in inverted_frame.measurements)


def test_inference_engine_corrupt_bytes_raises_controlled_error():
    engine = MediaInferenceEngine(detector=UnavailablePoseDetector())
    with pytest.raises(InferenceRuntimeError) as exc_info:
        engine.analyze_frame(
            data=b"not-an-image",
            index=0,
            timestamp_ms=0.0,
            expected_size=MediaSize(width=640, height=480),
            view=AssessmentView.FRONT,
        )
    assert exc_info.value.code == "FRAME_DECODE_FAILED"
