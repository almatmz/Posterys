"""End-to-end API tests for asynchronous media assessment jobs (POST-22)."""

from __future__ import annotations

import json
import threading
import time
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app
from app.media.inference import (
    InferenceRuntimeError,
    MediaInferenceEngine,
    PoseDetection,
    PoseLandmark,
    UnavailablePoseDetector,
)
from app.media.job_service import MediaJobService

SCHEMA = json.loads(
    (Path(__file__).resolve().parents[3] / "contracts/media-jobs.schema.json").read_text()
)
JOB_REQUIRED_KEYS = set(SCHEMA["definitions"]["job"]["required"])
RESULT_REQUIRED_KEYS = set(SCHEMA["definitions"]["result"]["required"])
FRAME_RESULT_REQUIRED_KEYS = set(SCHEMA["definitions"]["frameResult"]["required"])


def _make_image(
    width: int,
    height: int,
    *,
    fmt: str = "JPEG",
    background: int = 90,
    stripe: int | None = 180,
    exif_orientation: int | None = None,
) -> bytes:
    image = Image.new("RGB", (width, height), (background, background, background))
    if stripe is not None:
        draw = ImageDraw.Draw(image)
        for x in range(0, width, 16):
            draw.rectangle([x, 0, x + 7, height], fill=(stripe, stripe, stripe))
    buf = BytesIO()
    save_kwargs: dict[str, object] = {}
    if fmt == "JPEG":
        save_kwargs["quality"] = 85
    if exif_orientation is not None:
        exif = image.getexif()
        exif[274] = exif_orientation  # Orientation tag
        save_kwargs["exif"] = exif.tobytes()
    image.save(buf, format=fmt, **save_kwargs)
    return buf.getvalue()


def _image_manifest(
    *,
    request_id: str = "req-img-001",
    view: str = "front",
    mime_type: str = "image/jpeg",
    width: int = 640,
    height: int = 480,
    consent: object = True,
) -> dict[str, object]:
    return {
        "schemaVersion": "0.1.0-draft",
        "clientRequestId": request_id,
        "consentToProcess": consent,
        "view": view,
        "inputType": "image",
        "mimeType": mime_type,
        "sourceSize": {"width": width, "height": height},
    }


def _video_manifest(
    *,
    request_id: str = "req-vid-001",
    view: str = "front",
    duration_ms: float = 3000,
    source_size: tuple[int, int] = (1280, 720),
    frame_size: tuple[int, int] = (640, 360),
    frame_count: int = 3,
    consent: object = True,
) -> dict[str, object]:
    frames = []
    for i in range(frame_count):
        target = ((i + 0.5) * duration_ms) / frame_count
        frames.append(
            {
                "index": i,
                "filename": f"frame-{i:03d}.jpg",
                "timestampMs": target,
                "targetTimestampMs": target,
                "imageSize": {"width": frame_size[0], "height": frame_size[1]},
            }
        )
    return {
        "schemaVersion": "0.1.0-draft",
        "clientRequestId": request_id,
        "consentToProcess": consent,
        "view": view,
        "inputType": "video",
        "mimeType": "video/mp4",
        "sourceSize": {"width": source_size[0], "height": source_size[1]},
        "durationMs": duration_ms,
        "samplingVersion": "uniform-midpoints-v1",
        "frames": frames,
    }


def _full_body_landmarks() -> tuple[PoseLandmark, ...]:
    points = [PoseLandmark(0.5, 0.5, 0.0, 0.95) for _ in range(33)]
    coords = {
        0: (0.50, 0.15),
        11: (0.40, 0.30),
        12: (0.60, 0.30),
        13: (0.40, 0.45),
        14: (0.60, 0.45),
        15: (0.40, 0.60),
        16: (0.75, 0.45),
        23: (0.42, 0.58),
        24: (0.58, 0.58),
        25: (0.42, 0.76),
        26: (0.58, 0.76),
        27: (0.42, 0.92),
        28: (0.58, 0.92),
        29: (0.40, 0.94),
        30: (0.56, 0.94),
        31: (0.48, 0.94),
        32: (0.64, 0.94),
    }
    for idx, (x, y) in coords.items():
        points[idx] = PoseLandmark(x, y, 0.0, 0.95)
    return tuple(points)


class DeterministicDetector:
    def __init__(
        self,
        *,
        on_frame: callable | None = None,
        detection: PoseDetection | None = None,
    ) -> None:
        self._on_frame = on_frame
        self._detection = detection or PoseDetection(
            status="detected", landmarks=_full_body_landmarks()
        )
        self.calls = 0

    @property
    def runtime_version(self) -> str:
        return "deterministic-test/1.0.0"

    def detect(self, image: Image.Image) -> PoseDetection:
        call_index = self.calls
        self.calls += 1
        if self._on_frame is not None:
            self._on_frame(call_index, image)
        return self._detection

    def close(self) -> None:
        return None


def _poll_until_terminal(client: TestClient, job_id: str, timeout: float = 5.0) -> dict:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        response = client.get(f"/api/v1/assessment-jobs/{job_id}")
        assert response.status_code == 200
        body = response.json()
        if body["status"] in {"completed", "failed", "cancelled"}:
            return body
        time.sleep(0.01)
    raise AssertionError(f"Job {job_id} did not reach terminal state within {timeout}s")


def test_image_job_lifecycle_result_and_temp_cleanup(tmp_path: Path):
    detector = DeterministicDetector()
    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=detector),
        work_dir=tmp_path,
    )
    img_bytes = _make_image(640, 480, fmt="PNG")
    manifest = _image_manifest(mime_type="image/png", width=640, height=480)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("photo.png", img_bytes, "image/png")},
            )
            assert created.status_code == 202
            job = created.json()
            assert set(job) == JOB_REQUIRED_KEYS
            assert job["schemaVersion"] == "0.1.0-draft"
            assert job["clientRequestId"] == manifest["clientRequestId"]
            assert job["inputType"] == "image"
            assert job["view"] == "front"
            assert job["totalFrames"] == 1
            assert job["status"] == "queued"
            assert job["processedFrames"] == 0
            assert job["assessmentId"] is None
            assert job["error"] is None

            done = _poll_until_terminal(client, job["jobId"])
            assert done["status"] == "completed"
            assert done["processedFrames"] == 1
            assert done["assessmentId"] is not None
            assert done["error"] is None
            assert done["updatedAt"] >= done["createdAt"]

            result_response = client.get(f"/api/v1/assessment-jobs/{job['jobId']}/result")
            assert result_response.status_code == 200
            result = result_response.json()
            assert set(result) == RESULT_REQUIRED_KEYS
            assert result["jobId"] == job["jobId"]
            assert result["assessmentId"] == done["assessmentId"]
            assert result["inputType"] == "image"
            assert result["view"] == "front"
            assert len(result["frames"]) == 1

            frame = result["frames"][0]
            assert set(frame) == FRAME_RESULT_REQUIRED_KEYS
            assert frame["index"] == 0
            assert frame["timestampMs"] == 0
            assert frame["imageSize"] == {"width": 640, "height": 480}
            assert frame["quality"] == "USABLE"
            assert frame["reasons"] == []
            assert {m["key"] for m in frame["measurements"]} == {
                "shoulderTilt",
                "pelvicTilt",
                "torsoLean",
                "leftElbow",
                "rightElbow",
            }
            assert all(m["available"] is True and isinstance(m["value"], (int, float)) for m in frame["measurements"])

            # Temp directory must be completely removed after completion.
            assert list(tmp_path.iterdir()) == []
            assert detector.calls == 1
    finally:
        service.shutdown()


def test_video_job_tracks_progress_and_returns_ordered_frame_results(tmp_path: Path):
    frame_started = threading.Event()
    allow_continue = threading.Event()

    def pause_on_second_frame(call_index: int, _image: Image.Image) -> None:
        if call_index == 1:
            frame_started.set()
            assert allow_continue.wait(timeout=5.0)

    detector = DeterministicDetector(on_frame=pause_on_second_frame)
    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=detector),
        work_dir=tmp_path,
    )
    manifest = _video_manifest(view="side", frame_count=3)
    jpeg = _make_image(640, 360, fmt="JPEG")
    files = [
        ("frames", (f"frame-{i:03d}.jpg", jpeg, "image/jpeg"))
        for i in range(3)
    ]

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files=files,
            )
            assert created.status_code == 202
            job_id = created.json()["jobId"]

            # Wait until frame 1 finished and worker is paused on frame 2.
            assert frame_started.wait(timeout=5.0)

            in_progress = client.get(f"/api/v1/assessment-jobs/{job_id}")
            assert in_progress.status_code == 200
            snap = in_progress.json()
            assert snap["status"] == "processing"
            assert snap["processedFrames"] == 1
            assert snap["totalFrames"] == 3
            assert snap["assessmentId"] is None
            assert snap["error"] is None

            # Temp dir exists while processing and uses safe internal filenames only.
            temp_dirs = list(tmp_path.iterdir())
            assert len(temp_dirs) == 1
            assert sorted(p.name for p in temp_dirs[0].iterdir()) == [
                "frame-000.bin",
                "frame-001.bin",
                "frame-002.bin",
            ]

            # Result must return 409 JOB_NOT_COMPLETED while still processing.
            premature = client.get(f"/api/v1/assessment-jobs/{job_id}/result")
            assert premature.status_code == 409
            assert premature.json()["code"] == "JOB_NOT_COMPLETED"

            allow_continue.set()
            done = _poll_until_terminal(client, job_id)
            assert done["status"] == "completed"
            assert done["processedFrames"] == 3

            result = client.get(f"/api/v1/assessment-jobs/{job_id}/result").json()
            assert result["view"] == "side"
            assert len(result["frames"]) == 3
            for i, frame in enumerate(result["frames"]):
                assert frame["index"] == i
                assert frame["timestampMs"] == manifest["frames"][i]["timestampMs"]
                assert frame["imageSize"] == {"width": 640, "height": 360}
                assert {m["key"] for m in frame["measurements"]} == {
                    "leftElbow",
                    "rightElbow",
                    "leftKnee",
                    "rightKnee",
                    "leftFootPitch",
                    "rightFootPitch",
                }

            # Temp directory cleaned after completion.
            assert list(tmp_path.iterdir()) == []
    finally:
        allow_continue.set()
        service.shutdown()


def test_idempotent_retry_and_request_key_conflict(tmp_path: Path):
    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=UnavailablePoseDetector()),
        work_dir=tmp_path,
    )
    img1 = _make_image(480, 480, fmt="JPEG", background=100)
    img2 = _make_image(480, 480, fmt="JPEG", background=140)
    manifest = _image_manifest(request_id="idem-key-1", width=480, height=480)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            first = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("pose.jpg", img1, "image/jpeg")},
            )
            assert first.status_code == 202
            job_id = first.json()["jobId"]
            done = _poll_until_terminal(client, job_id)
            assert done["status"] == "completed"

            # Identical retry returns the same job (now completed) without re-creating.
            retry = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("pose.jpg", img1, "image/jpeg")},
            )
            assert retry.status_code == 202
            assert retry.json()["jobId"] == job_id
            assert retry.json()["status"] == "completed"

            # Same clientRequestId with different binary payload -> 409 REQUEST_KEY_CONFLICT.
            diff_bytes = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("pose.jpg", img2, "image/jpeg")},
            )
            assert diff_bytes.status_code == 409
            assert diff_bytes.json()["code"] == "REQUEST_KEY_CONFLICT"

            # Same clientRequestId with different manifest view -> 409 REQUEST_KEY_CONFLICT.
            diff_view = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps({**manifest, "view": "side"})},
                files={"file": ("pose.jpg", img1, "image/jpeg")},
            )
            assert diff_view.status_code == 409
            assert diff_view.json()["code"] == "REQUEST_KEY_CONFLICT"
    finally:
        service.shutdown()


def test_cancellation_stops_processing_cleans_temp_files_and_preserves_terminal_states(
    tmp_path: Path,
):
    started = threading.Event()
    release = threading.Event()

    def block_first_frame(call_index: int, _image: Image.Image) -> None:
        if call_index == 0:
            started.set()
            release.wait(timeout=5.0)

    detector = DeterministicDetector(on_frame=block_first_frame)
    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=detector),
        work_dir=tmp_path,
    )
    manifest = _video_manifest(request_id="cancel-vid-1", frame_count=3)
    jpeg = _make_image(640, 360, fmt="JPEG")
    files = [("frames", (f"frame-{i:03d}.jpg", jpeg, "image/jpeg")) for i in range(3)]

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files=files,
            )
            assert created.status_code == 202
            job_id = created.json()["jobId"]
            assert started.wait(timeout=5.0)

            cancelled = client.post(f"/api/v1/assessment-jobs/{job_id}/cancel")
            assert cancelled.status_code == 200
            assert cancelled.json()["status"] == "cancelled"
            assert cancelled.json()["assessmentId"] is None
            assert cancelled.json()["error"] is None

            # Repeating cancel is idempotent.
            repeat = client.post(f"/api/v1/assessment-jobs/{job_id}/cancel")
            assert repeat.status_code == 200
            assert repeat.json()["status"] == "cancelled"

            # Release worker; it must not overwrite cancelled state or continue remaining frames.
            release.set()
            deadline = time.monotonic() + 5.0
            while list(tmp_path.iterdir()) and time.monotonic() < deadline:
                time.sleep(0.01)

            assert list(tmp_path.iterdir()) == []
            assert detector.calls == 1
            assert client.get(f"/api/v1/assessment-jobs/{job_id}").json()["status"] == "cancelled"
            assert client.get(f"/api/v1/assessment-jobs/{job_id}/result").status_code == 409

            # Cancel after completion returns the completed state unchanged.
            quick_manifest = _image_manifest(request_id="done-img-1", width=640, height=480)
            quick_created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(quick_manifest)},
                files={"file": ("ok.jpg", _make_image(640, 480), "image/jpeg")},
            )
            quick_id = quick_created.json()["jobId"]
            completed = _poll_until_terminal(client, quick_id)
            assert completed["status"] == "completed"

            late_cancel = client.post(f"/api/v1/assessment-jobs/{quick_id}/cancel")
            assert late_cancel.status_code == 200
            assert late_cancel.json()["status"] == "completed"
            assert late_cancel.json()["assessmentId"] == completed["assessmentId"]
    finally:
        release.set()
        service.shutdown()


def test_unexpected_worker_failure_is_sanitized_and_cleans_temp_files(tmp_path: Path):
    def explode(_call_index: int, _image: Image.Image) -> None:
        raise RuntimeError("SECRET_TOKEN=abcd1234 /private/internal/path")

    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=DeterministicDetector(on_frame=explode)),
        work_dir=tmp_path,
    )
    manifest = _image_manifest(request_id="fail-secret-1", width=640, height=480)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("img.jpg", _make_image(640, 480), "image/jpeg")},
            )
            assert created.status_code == 202
            job_id = created.json()["jobId"]

            failed = _poll_until_terminal(client, job_id)
            assert failed["status"] == "failed"
            assert failed["assessmentId"] is None
            assert failed["error"]["code"] == "PROCESSING_FAILED"
            message = failed["error"]["message"]
            assert "SECRET_TOKEN" not in message
            assert "abcd1234" not in message
            assert "/private/internal" not in message
            assert "RuntimeError" not in message

            # Result endpoint rejects failed jobs with 409 JOB_NOT_COMPLETED.
            res = client.get(f"/api/v1/assessment-jobs/{job_id}/result")
            assert res.status_code == 409
            assert res.json()["code"] == "JOB_NOT_COMPLETED"

            # Cancelling a failed job returns failed state unchanged.
            cancel = client.post(f"/api/v1/assessment-jobs/{job_id}/cancel")
            assert cancel.status_code == 200
            assert cancel.json()["status"] == "failed"

            # Temp dir cleaned up on failure.
            assert list(tmp_path.iterdir()) == []
    finally:
        service.shutdown()


def test_controlled_inference_error_exposes_safe_code(tmp_path: Path):
    def fail_runtime(_call_index: int, _image: Image.Image) -> None:
        raise InferenceRuntimeError(
            "INFERENCE_RUNTIME_FAILED",
            "Server-side pose inference failed while evaluating a frame.",
        )

    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=DeterministicDetector(on_frame=fail_runtime)),
        work_dir=tmp_path,
    )
    manifest = _image_manifest(request_id="fail-controlled-1", width=640, height=480)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            job_id = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("img.jpg", _make_image(640, 480), "image/jpeg")},
            ).json()["jobId"]
            failed = _poll_until_terminal(client, job_id)
            assert failed["status"] == "failed"
            assert failed["error"] == {
                "code": "INFERENCE_RUNTIME_FAILED",
                "message": "Server-side pose inference failed while evaluating a frame.",
            }
            assert list(tmp_path.iterdir()) == []
    finally:
        service.shutdown()


def test_invalid_submissions_are_rejected_safely():
    with TestClient(create_app()) as client:
        valid_jpeg = _make_image(640, 480, fmt="JPEG")
        valid_png = _make_image(640, 480, fmt="PNG")

        # Non-multipart content type -> 415.
        non_mp = client.post("/api/v1/assessment-jobs", json={"manifest": {}})
        assert non_mp.status_code == 415
        assert non_mp.json()["code"] == "UNSUPPORTED_CONTENT_TYPE"

        # Missing consent / false consent / string "true" -> 403.
        for bad_consent in (False, None, "true", 1):
            res = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(_image_manifest(consent=bad_consent))},
                files={"file": ("a.jpg", valid_jpeg, "image/jpeg")},
            )
            assert res.status_code == 403
            assert res.json()["code"] == "PROCESSING_CONSENT_REQUIRED"

        # Malformed JSON manifest -> 422.
        bad_json = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": "{not-json"},
            files={"file": ("a.jpg", valid_jpeg, "image/jpeg")},
        )
        assert bad_json.status_code == 422
        assert bad_json.json()["code"] == "INVALID_MANIFEST"

        # Oversized manifest (> 64 KiB) -> 413.
        big_manifest = json.dumps(_image_manifest()) + (" " * (65 * 1024))
        oversized_manifest = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": big_manifest},
            files={"file": ("a.jpg", valid_jpeg, "image/jpeg")},
        )
        assert oversized_manifest.status_code == 413
        assert oversized_manifest.json()["code"] == "MANIFEST_TOO_LARGE"

        # Extra unexpected multipart field -> 422.
        extra_field = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest()), "unexpected": "1"},
            files={"file": ("a.jpg", valid_jpeg, "image/jpeg")},
        )
        assert extra_field.status_code == 422
        assert extra_field.json()["code"] == "INVALID_MEDIA_PARTS"

        # Empty file -> 422.
        empty = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest())},
            files={"file": ("a.jpg", b"", "image/jpeg")},
        )
        assert empty.status_code == 422
        assert empty.json()["code"] == "EMPTY_FILE"

        # File > 10 MiB -> 413.
        too_large = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest())},
            files={"file": ("big.jpg", b"\xff\xd8\xff" + b"\x00" * (10 * 1024 * 1024), "image/jpeg")},
        )
        assert too_large.status_code == 413
        assert too_large.json()["code"] == "FILE_TOO_LARGE"

        # Unsupported extension -> 415.
        wrong_ext = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest())},
            files={"file": ("clip.gif", valid_jpeg, "image/gif")},
        )
        assert wrong_ext.status_code == 415
        assert wrong_ext.json()["code"] == "UNSUPPORTED_FILE_TYPE"

        # Magic bytes mismatch (PNG bytes named .jpg) -> 415.
        spoofed = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest(mime_type="image/jpeg"))},
            files={"file": ("spoof.jpg", valid_png, "image/jpeg")},
        )
        assert spoofed.status_code == 415
        assert spoofed.json()["code"] == "FILE_CONTENT_MISMATCH"

        # Corrupt JPEG -> 422.
        corrupt = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest())},
            files={"file": ("broken.jpg", b"\xff\xd8\xff\xe0truncated", "image/jpeg")},
        )
        assert corrupt.status_code == 422
        assert corrupt.json()["code"] == "INVALID_IMAGE"

        # Manifest sourceSize mismatch -> 422.
        wrong_dim = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_image_manifest(width=800, height=600))},
            files={"file": ("a.jpg", valid_jpeg, "image/jpeg")},
        )
        assert wrong_dim.status_code == 422
        assert wrong_dim.json()["code"] == "IMAGE_DIMENSIONS_MISMATCH"

        # Video job sending 'file' instead of 'frames' -> 422.
        vid_manifest = _video_manifest(frame_count=2)
        vid_with_file = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(vid_manifest)},
            files={"file": ("clip.mp4", b"fake-mp4", "video/mp4")},
        )
        assert vid_with_file.status_code == 422
        assert vid_with_file.json()["code"] == "INVALID_MEDIA_PARTS"

        # Video job with > 30 frames -> 413 FRAME_COUNT_EXCEEDED.
        too_many = _video_manifest(frame_count=31)
        over_30 = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(too_many)},
            files=[("frames", (f"frame-{i:03d}.jpg", valid_jpeg, "image/jpeg")) for i in range(31)],
        )
        assert over_30.status_code == 413
        assert over_30.json()["code"] == "FRAME_COUNT_EXCEEDED"

        # Video job with path traversal filename in manifest -> 422.
        traversal = _video_manifest(frame_count=1)
        traversal["frames"][0]["filename"] = "../frame-000.jpg"
        trav_res = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(traversal)},
            files=[("frames", ("../frame-000.jpg", _make_image(640, 360), "image/jpeg"))],
        )
        assert trav_res.status_code == 422

        # Video job with frame > 512 KiB -> 413 FRAME_TOO_LARGE.
        one_vid = _video_manifest(frame_count=1)
        big_frame = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(one_vid)},
            files=[("frames", ("frame-000.jpg", b"\xff\xd8\xff" + b"\x00" * (512 * 1024), "image/jpeg"))],
        )
        assert big_frame.status_code == 413
        assert big_frame.json()["code"] == "FRAME_TOO_LARGE"

        # Video job with frame count mismatch -> 422.
        mismatch_count = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(_video_manifest(frame_count=2))},
            files=[("frames", ("frame-000.jpg", _make_image(640, 360), "image/jpeg"))],
        )
        assert mismatch_count.status_code == 422
        assert mismatch_count.json()["code"] == "FRAME_COUNT_MISMATCH"

        # Video job with non-increasing timestamps -> 422.
        bad_ts = _video_manifest(frame_count=2)
        bad_ts["frames"][1]["timestampMs"] = bad_ts["frames"][0]["timestampMs"]
        bad_ts_res = client.post(
            "/api/v1/assessment-jobs",
            data={"manifest": json.dumps(bad_ts)},
            files=[
                ("frames", ("frame-000.jpg", _make_image(640, 360), "image/jpeg")),
                ("frames", ("frame-001.jpg", _make_image(640, 360), "image/jpeg")),
            ],
        )
        assert bad_ts_res.status_code == 422
        assert bad_ts_res.json()["code"] == "INVALID_FRAME_TIMESTAMPS"

        # Unknown job routes return 404 JOB_NOT_FOUND.
        assert client.get("/api/v1/assessment-jobs/missing-id").status_code == 404
        assert client.get("/api/v1/assessment-jobs/missing-id/result").status_code == 404
        assert client.post("/api/v1/assessment-jobs/missing-id/cancel").status_code == 404


def test_capacity_throttling_and_ttl_expiry(tmp_path: Path):
    now = [1000.0]
    started = threading.Event()
    release = threading.Event()

    def block_first(call_index: int, _image: Image.Image) -> None:
        if call_index == 0:
            started.set()
            release.wait(timeout=5.0)

    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=DeterministicDetector(on_frame=block_first)),
        max_workers=1,
        max_active_jobs=1,
        job_ttl_seconds=60.0,
        work_dir=tmp_path,
        monotonic_clock=lambda: now[0],
    )
    img = _make_image(480, 480)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            first = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(_image_manifest(request_id="cap-1", width=480, height=480))},
                files={"file": ("a.jpg", img, "image/jpeg")},
            )
            assert first.status_code == 202
            job_id = first.json()["jobId"]
            assert started.wait(timeout=5.0)

            # Second distinct job hits 429 TOO_MANY_JOBS with Retry-After header.
            throttled = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(_image_manifest(request_id="cap-2", width=480, height=480))},
                files={"file": ("b.jpg", img, "image/jpeg")},
            )
            assert throttled.status_code == 429
            assert throttled.json()["code"] == "TOO_MANY_JOBS"
            assert "retry-after" in throttled.headers

            release.set()
            done = _poll_until_terminal(client, job_id)
            assert done["status"] == "completed"

            # Advance clock past TTL -> job expires and returns 404.
            now[0] += 61.0
            expired = client.get(f"/api/v1/assessment-jobs/{job_id}")
            assert expired.status_code == 404
            assert expired.json()["code"] == "JOB_NOT_FOUND"
    finally:
        release.set()
        service.shutdown()


def test_exif_rotated_jpeg_matches_display_dimensions(tmp_path: Path):
    service = MediaJobService(
        inference_engine=MediaInferenceEngine(detector=UnavailablePoseDetector()),
        work_dir=tmp_path,
    )
    # Stored 640x480 with EXIF Orientation=6 (90° CW) => upright display size is 480x640.
    rotated_jpeg = _make_image(640, 480, fmt="JPEG", exif_orientation=6)
    manifest = _image_manifest(request_id="exif-1", width=480, height=640)

    try:
        with TestClient(create_app(media_job_service=service)) as client:
            created = client.post(
                "/api/v1/assessment-jobs",
                data={"manifest": json.dumps(manifest)},
                files={"file": ("portrait.jpg", rotated_jpeg, "image/jpeg")},
            )
            assert created.status_code == 202
            done = _poll_until_terminal(client, created.json()["jobId"])
            assert done["status"] == "completed"
            result = client.get(f"/api/v1/assessment-jobs/{done['jobId']}/result").json()
            assert result["frames"][0]["imageSize"] == {"width": 480, "height": 640}
    finally:
        service.shutdown()
