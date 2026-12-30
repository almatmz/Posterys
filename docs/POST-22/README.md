# POST-22 — Media validation, asynchronous jobs, and server-side inference

**Owner:** Diana Sabulla Ziyadullakyzy. **Status:** backend validation, asynchronous job lifecycle API, temporary file cleanup, and server-side inference integration implemented in `apps/api/app/media/`.

## Architecture and processing boundary

This service implements the server side of the [POST-21 media jobs contract](../../contracts/media-jobs.ts) ([JSON Schema](../../contracts/media-jobs.schema.json)) while preserving the existing synchronous quality endpoint (`POST /api/v1/assessments/images`) and live-camera privacy boundary ([ADR-0002](../adr/0002-local-live-consented-media.md)):

- **No live frames cross the API**: only explicitly consented uploaded images (`image/jpeg`, `image/png`) or client-sampled MP4 JPEG frames plus metadata are accepted.
- **Authoritative validation before acceptance**: `POST /api/v1/assessment-jobs` parses the multipart payload with bounded reads, verifies explicit boolean processing consent, validates manifest structure and cross-field invariants, verifies file magic bytes, MIME type, Pillow decoding, decompression-bomb bounds, EXIF-aware display dimensions, and per-frame/total byte caps before enqueuing any job.
- **Asynchronous background worker pool**: accepted jobs return HTTP `202` in `queued` state immediately and execute in a bounded `ThreadPoolExecutor` (`MediaJobService`), keeping the FastAPI event loop responsive while updating `status` (`queued` -> `processing` -> `completed` | `failed` | `cancelled`) and `processedFrames`.
- **Isolated temporary storage with guaranteed cleanup**: validated frames are staged in a per-job `0700` temporary directory using safe internal filenames (`frame-000.bin`..`frame-NNN.bin`, never client-supplied filenames). Directories are deterministically removed on job completion, failure, cancellation, TTL eviction, and application shutdown.
- **Server-side inference integration**: `MediaInferenceEngine` decodes each frame, computes image quality metrics (`evaluate_image_quality`), invokes a pluggable `PoseDetector`, runs coordinated POST-19 pose quality gating, and computes POST-20 2D full-body image-plane angles (`shoulderTilt`, `pelvicTilt`, `torsoLean`, `leftElbow`, `rightElbow` for `front`; `leftElbow`, `rightElbow`, `leftKnee`, `rightKnee`, `leftFootPitch`, `rightFootPitch` for `side`).
  - When the optional `mediapipe` Python package and `pose_landmarker_lite.task` model asset are installed/configured (`POSTERYS_POSE_MODEL_PATH` or `apps/client/public/mediapipe/pose_landmarker_lite.task`), `MediaPipePoseDetector` runs MediaPipe Tasks Vision `PoseLandmarker` (`RunningMode.IMAGE`, `num_poses=1`).
  - When `mediapipe` or the model asset is absent and `POSTERYS_INFERENCE_BACKEND=auto` (default), `UnavailablePoseDetector` runs honestly without fabricating landmarks or angles: image quality is still evaluated, measurements are marked `available: false, value: null`, and reasons include `PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER` and `SERVER_POSE_MODEL_UNAVAILABLE`.
  - Unusable frames (`TOO_DARK`, `OVEREXPOSED`, `LOW_CONTRAST`, `LOW_RESOLUTION`, `NO_PERSON_DETECTED`, `REQUIRED_LANDMARKS_OCCLUDED`, `SUBJECT_CLIPPED`, `CAMERA_ANGLE_INVERTED`) never emit measurements (`available: false, value: null`).

## HTTP API endpoints

| Method & Path | Status | Description |
| --- | --- | --- |
| `POST /api/v1/assessment-jobs` | `202` | Accepts `multipart/form-data` with `manifest` JSON and either one `file` (`inputType: "image"`) or 1–30 `frames` (`inputType: "video"`). Returns `MediaJob`. |
| `GET /api/v1/assessment-jobs/{job_id}` | `200` | Returns the authoritative `MediaJob` snapshot (`queued`, `processing`, `completed`, `failed`, `cancelled`). |
| `GET /api/v1/assessment-jobs/{job_id}/result` | `200` | Returns `MediaJobResult` when `status == "completed"`; returns `409 JOB_NOT_COMPLETED` otherwise, or `404 JOB_NOT_FOUND` if missing/expired. |
| `POST /api/v1/assessment-jobs/{job_id}/cancel` | `200` | Cancels a `queued` or `processing` job and returns the authoritative `MediaJob` snapshot. Repeating cancellation is idempotent. If `completed` or `failed` won the race, returns that terminal state unchanged. |

### Idempotency and retention scope

- `clientRequestId` (1–128 characters) is fingerprinted together with the canonicalized manifest and SHA-256 digests of every uploaded binary part.
- Repeating an identical request with the same `clientRequestId` returns HTTP `202` with the existing job snapshot (including if already terminal).
- Reusing `clientRequestId` with a different manifest or binary payload returns HTTP `409 REQUEST_KEY_CONFLICT`.
- Job state, results, and idempotency keys are currently process-local (consistent with `SessionService` and [ADR-0003](../adr/0003-session-lifecycle-memory.md)). Terminal jobs expire after `POSTERYS_MEDIA_JOB_TTL_SECONDS` (default 3600 s) or when the retained terminal job cap (`POSTERYS_MEDIA_MAX_RETAINED_JOBS`, default 200) is exceeded. Durable persistence and user ownership are scoped to POST-25.

## Processing limits

| Limit | Default | Enforcement point |
| --- | --- | --- |
| Manifest JSON size | `64 KiB` | `POST /api/v1/assessment-jobs` (`413 MANIFEST_TOO_LARGE` / `413 PAYLOAD_TOO_LARGE`) |
| Single image upload size | `10 MiB` (`10,485,760` bytes) | Bounded upload read (`413 FILE_TOO_LARGE`) |
| Single image decoded area | `25,000,000` pixels (25 MP) | Pre-decode header check + Pillow decompression-bomb guard (`422 IMAGE_DIMENSIONS_TOO_LARGE`) |
| Supported image formats | JPEG (`.jpg`, `.jpeg`), PNG (`.png`) | Extension, magic bytes, Content-Type, manifest `mimeType`, Pillow format (`415`) |
| Video source duration | `0 < durationMs <= 60,000` ms | Manifest validation (`422 INVALID_MANIFEST` / `422 INVALID_VIDEO_METADATA`) |
| Video source area | `<= 3840 × 2160` (`8,294,400` px) | Manifest validation (`422 VIDEO_DIMENSIONS_TOO_LARGE`) |
| Sampled video frames per job | `1` to `30` (`uniform-midpoints-v1`) | Manifest & multipart count checks (`413 FRAME_COUNT_EXCEEDED`, `422 FRAME_COUNT_MISMATCH`) |
| Sampled frame dimensions | Long side `<= 1280` px, no upscaling | Manifest & Pillow decode checks (`422 INVALID_FRAME_DIMENSIONS`, `422 FRAME_DIMENSIONS_MISMATCH`) |
| Per-frame JPEG size | `<= 512 KiB` (`524,288` bytes) | Bounded upload read (`413 FRAME_TOO_LARGE`) |
| Total sampled frames payload | `<= 15 MiB` (`15,728,640` bytes) | Cumulative upload read cap (`413 PAYLOAD_TOO_LARGE`) |
| Active jobs (`queued` + `processing`) | `16` (`POSTERYS_MEDIA_MAX_ACTIVE_JOBS`) | Service queue gate (`429 TOO_MANY_JOBS` + `Retry-After`) |
| Background worker threads | `2` (`POSTERYS_MEDIA_WORKERS`) | Bounded `ThreadPoolExecutor` |
| Completed/terminal job TTL | `3600` s (`POSTERYS_MEDIA_JOB_TTL_SECONDS`) | Pruned lazily on read/write (`404 JOB_NOT_FOUND`) |
| Max retained terminal jobs | `200` (`POSTERYS_MEDIA_MAX_RETAINED_JOBS`) | Oldest terminal jobs evicted under lock |

## Error handling and security guarantees

All synchronous HTTP errors use the shared envelope `{ "code": "...", "message": "...", "details": {} }`. Asynchronous worker failures use `{ "code": "...", "message": "..." }` inside the `MediaJob.error` field.

| HTTP | Error code | Cause |
| --- | --- | --- |
| `403` | `PROCESSING_CONSENT_REQUIRED` | `consentToProcess` is missing, `false`, or not strictly boolean `true`. |
| `404` | `JOB_NOT_FOUND` | Unknown or expired `job_id`. |
| `409` | `REQUEST_KEY_CONFLICT` | `clientRequestId` reused with a different manifest or binary payload. |
| `409` | `JOB_NOT_COMPLETED` | Result requested while job is `queued`, `processing`, `failed`, or `cancelled`. |
| `413` | `MANIFEST_TOO_LARGE`, `FILE_TOO_LARGE`, `FRAME_TOO_LARGE`, `FRAME_COUNT_EXCEEDED`, `PAYLOAD_TOO_LARGE` | Request exceeds size or frame count limits. |
| `415` | `UNSUPPORTED_CONTENT_TYPE`, `UNSUPPORTED_FILE_TYPE`, `FILE_CONTENT_MISMATCH` | Non-multipart request, unsupported media type/extension, or spoofed magic bytes/MIME/decoded format. |
| `422` | `INVALID_MULTIPART_REQUEST`, `INVALID_MANIFEST`, `INVALID_MEDIA_PARTS`, `EMPTY_FILE`, `INVALID_IMAGE`, `IMAGE_DIMENSIONS_TOO_LARGE`, `IMAGE_DIMENSIONS_MISMATCH`, `VIDEO_DIMENSIONS_TOO_LARGE`, `INVALID_VIDEO_METADATA`, `INVALID_FRAME_SEQUENCE`, `INVALID_FRAME_FILENAME`, `INVALID_FRAME_TIMESTAMPS`, `INVALID_FRAME_DIMENSIONS`, `FRAME_COUNT_MISMATCH`, `FRAME_FILENAME_MISMATCH`, `FRAME_DIMENSIONS_MISMATCH` | Malformed multipart/JSON, invalid cross-field properties, corrupt media, or dimension mismatch. |
| `429` | `TOO_MANY_JOBS` | Active job queue limit reached (includes `Retry-After` header). |
| `500` | `INTERNAL_ERROR` | Unexpected unhandled server error (sanitized; details logged server-side only). |
| `503` | `SERVICE_UNAVAILABLE` | Service is shutting down and not accepting new jobs. |

### Asynchronous job failure codes (`MediaJob.error`)

- `FRAME_DECODE_FAILED`: safe message when a staged frame cannot be decoded in the worker.
- `INFERENCE_RUNTIME_FAILED`: safe message when the pose inference runtime fails on a frame.
- `PROCESSING_FAILED`: generic safe fallback for any unexpected worker exception. Internal tracebacks, filesystem paths, exception class names, and environment details are logged server-side and never exposed to clients.

## Configuration

Optional environment variables (also listed in [apps/api/.env.example](../../apps/api/.env.example)):

- `POSTERYS_INFERENCE_BACKEND`: `auto` (default — uses MediaPipe when installed and `.task` model is present, otherwise falls back honestly to quality-only), `mediapipe` (require MediaPipe at startup), or `unavailable` (force quality-only).
- `POSTERYS_POSE_MODEL_PATH`: optional path to `pose_landmarker_lite.task` (defaults to `apps/client/public/mediapipe/pose_landmarker_lite.task` if present).
- `POSTERYS_MEDIA_WORKERS`: worker thread count (default `2`).
- `POSTERYS_MEDIA_MAX_ACTIVE_JOBS`: max queued + processing jobs (default `16`).
- `POSTERYS_MEDIA_MAX_RETAINED_JOBS`: max retained terminal jobs in memory (default `200`).
- `POSTERYS_MEDIA_JOB_TTL_SECONDS`: retention TTL for terminal jobs in seconds (default `3600`).
- `POSTERYS_MEDIA_WORK_DIR`: optional parent directory for per-job temporary staging folders.

## Implementation files and verification

- Wire contracts: [apps/api/app/media/job_contracts.py](../../apps/api/app/media/job_contracts.py)
- Authoritative validation: [apps/api/app/media/job_validation.py](../../apps/api/app/media/job_validation.py)
- Server-side inference & geometry: [apps/api/app/media/inference.py](../../apps/api/app/media/inference.py)
- Async job coordinator & cleanup: [apps/api/app/media/job_service.py](../../apps/api/app/media/job_service.py)
- HTTP routes & wiring: [apps/api/app/media/job_routes.py](../../apps/api/app/media/job_routes.py), [apps/api/app/main.py](../../apps/api/app/main.py)
- Automated tests: [apps/api/tests/test_media_inference.py](../../apps/api/tests/test_media_inference.py), [apps/api/tests/test_media_jobs.py](../../apps/api/tests/test_media_jobs.py)

Verification commands from the repository root:

```text
uv run --frozen --project apps/api pytest apps/api/tests -v
```
