# Integration contracts

[POST-21 media jobs](../docs/POST-21/README.md) defines [types](media-jobs.ts) and a [schema](media-jobs.schema.json) for asynchronous jobs and sampled video-frame handoffs, now implemented on the backend by [POST-22](../docs/POST-22/README.md) under `/api/v1/assessment-jobs`. The existing synchronous image contract (`POST /api/v1/assessments/images`) remains unchanged.

The current FastAPI-generated specification is also stored as [openapi.json](openapi.json). It describes implemented routes only; the course architecture and remaining increments are documented in [PA2](../docs/pa2/README.md). JSON Schema/TypeScript fixtures below remain the draft cross-feature contract.

While the API is running, its `/openapi.json` endpoint serves the current schema. Save that response to refresh this snapshot alongside route/model changes; proposed future routes do not belong in it.

The current contracts describe the implemented scaffold. Active POST-21/22/23/25 work will add versioned job/history/ownership definitions and matching fixtures; the minimum course baseline does not cancel that work. See the [team plan](../docs/project-plan.md#8-ten-week-project-plan).

Status: **0.1.0-draft; pending team review**. These files propose the POST-15 handoff. They do not record team approval. POST-14 implements a local, process-memory session API using these draft types.

`posterys.schema.json` is the language-neutral wire format (JSON Schema draft 7). `types.ts` is its client representation. Run the client contract tests when changing either. Review a schema change together with its fixtures and affected consumers. Python consumers can implement matching Pydantic models once the owning feature is ready.

| Definition         | Producer                                     | Consumer                                          | Scope                                                          |
| ------------------ | -------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------- |
| `cameraEvent`      | Almat, camera lifecycle                      | Zhanel, live sessions                             | Start request, start, pause, resume, stop, failure, disconnect |
| `poseFrame`              | Almat, MediaPipe adapter                     | Zhanel, pose analysis; Diana, quality & media     | One person, 33 points or no detected person                                            |
| `frameQualityAssessment` | Diana, POST-19 quality gate                  | Client Monitor/Photo UI, Zhanel, live assessment  | Person visibility, frame coverage, lighting, camera position, warnings & recovery hints |
| `assessmentResult`       | Zhanel, live analysis; Diana, media analysis | Client result views                               | Experimental live analyser implemented in POST-14; server image measurements pending   |
| `sessionSummary`         | Zhanel, session API                          | Camera/session integration and history            | Local POST-14 session scaffold; no durable persistence                                 |
| `apiError`               | API                                          | Client                                            | `code`, `message`, `details`                                                           |

## Camera and timestamp semantics

Only session summaries and their aggregate counters cross the local session API boundary. No live image, bitmap, video stream, or per-frame landmarks are uploaded by this scaffold.

`timestampMs` is a nonnegative, monotonic timestamp in milliseconds from the local processing time origin (`performance.now()`). It supports ordering and durations within one client run; it is not a UTC time or a timestamp comparable across machines. Camera events also include `occurredAt`, an ISO 8601 UTC timestamp. `startedAt` and `endedAt` in session summaries are UTC timestamps. The client session controller maps camera events to a session ID and excludes paused time from assessed and unknown time. The server timestamps describe API receipt/completion, so their difference can include pauses and network delays; it need not equal the client duration counters.

`sessionCreate.clientRequestId` is optional (string of 1–128 characters, or null). One non-null key with the same settings returns the same server session; different settings return 409. The key is process-local and survives neither server restart nor multiple independent workers. `fixtures/session-create.json` shows the client request. Existing callers without a key keep their previous behavior.

The session UI currently creates `seated` sessions only. `full_body` is accepted by the API contract for later work. Assessed time covers fresh usable analysis results; unknown time covers other active periods. Results expire 1,000 ms after their frame timestamp. `deviationCount` counts transitions into deviation, with pauses/unknown periods breaking an episode. Pause/Resume retain the ID and reference; Stop clears the reference and freezes the finish payload. See `docs/POST-14/README.md` for retry behavior and limits. The analysis pipeline version includes the reference algorithm version as well as the detector SDK and model.

Camera states are `idle`, `requesting`, `streaming`, `paused`, `error`. Pause disables video tracks and terminates pose processing, but keeps the camera stream allocated. Stop releases every track. A permission prompt cannot be dismissed programmatically; if it resolves after Stop or navigation, its stream is immediately released. A new Start supersedes older pending requests.

POST-18 device selection, enumeration and temporary-interruption flags are client state only; the wire formats above are unchanged. Switching devices requires Stop and a new Start/reference. A muted track retains the existing session/reference but supplies no usable observation until input returns. Ended or removed active devices end the session; no fallback device is opened automatically. See the [POST-18 handoff and checks](../docs/web-desktop-scaffold.md#post-18-camera-integration-and-interface).

## Pose adapter input and output

Worker input: a transferred `ImageBitmap`, increasing `timestampMs`, source (`camera` or `sample`), and view (`front` or `side`). The bitmap is released after detection. Only one frame is processed at once; camera processing is capped at 12 fps and skips intermediate frames.

Worker output: a `poseFrame` with original `imageSize`, capture state, detection status, normalized landmarks, world landmarks, and model/runtime identity. No detected person produces empty arrays with `status: no_pose`. A runtime or camera error is a separate lifecycle error, not a valid posture result.

- Landmark indices follow MediaPipe Pose's 33-point order.
- `x` and `y` are normalized by the original image width and height. Values may lie outside the image; do not clamp them or treat that as valid visibility.
- Image-space `z` is MediaPipe's relative depth, with the hip midpoint as origin and a scale approximately comparable to normalized `x`. It is **not metres** and is not normalized by image height.
- `worldLandmarks` are model-estimated world coordinates in metres around the hip midpoint, not calibrated clinical measurements.
- `visibility` is a model score in `[0, 1]`, not posture correctness. The drawing threshold of 0.5 is a visualization setting, not the team's final quality gate.
- Inference receives unmirrored images. Only camera preview and overlay are mirrored together. Sample images are not mirrored.
- `view` is user-supplied metadata, not an automatically verified camera orientation.

## Analysis handoff

Zhanel's analyzer accepts landmarks, image size, view, reference and settings. It returns `WITHIN_REFERENCE`, `DEVIATION` or `NO_DATA`, measurements and reason codes. The POST-19 quality gate is connected to the live flow: unusable input blocks calibration collection, clears filter history and valid posture feedback, and produces `NO_DATA`; degraded input displays warnings while allowing tracking to continue. Quality thresholds remain experimental and require evaluation. Unknown measurements use `available: false` and `value: null`; zero is a real measurement, not a missing value.

`fixtures/assessment-no-data.json` is explicitly an unconnected-analyzer example. Monitor shows experimental front-view comparison after calibration. The sample does not represent a medical assessment.

## HTTP implemented now

`GET /health` returns HTTP 200 and the exact body:

```json
{
  "status": "ok",
  "service": "posterys-api",
  "version": "0.1.0",
  "contractVersion": "0.1.0-draft"
}
```

Unknown routes and unsupported methods return `{ "code": "...", "message": "...", "details": {} }`. Interactive OpenAPI documentation is at `http://127.0.0.1:8000/docs`; the generated specification is at `/openapi.json`. The local POST-14 session routes are documented in `apps/api/app/sessions/README.md`. The JPEG/PNG endpoint `POST /api/v1/assessments/images` validates the selected file and returns an initial quality result; server pose measurements remain pending. See [POST-16](../docs/POST-16/README.md). Authentication, durable storage and video jobs are outside the course MVP; active-desktop reminder settings remain planned. CORS is limited to explicit local client origins. Health does not accept media or require a database.

## Review checklist

- All three owners confirm coordinate units, timestamps, states, schema ownership and fixtures.
- Zhanel confirms analyzer inputs, session events, durations and result fields.
- Diana confirms quality/coverage and compatibility with media results.
- Almat confirms camera behavior and runtime details on the first target OS.
- Record reviewers, PR and acceptance outcome here after review actually happens.

References: [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web).
