# POST-21 Media upload flow

**Owner:** Almat. **Status:** image/video upload flow integrated with the POST-22 job API and POST-20 measurement keys. The client owns media selection, local sampling and job presentation; the backend implementation is documented in [POST-22](../POST-22/README.md).

## Current client behaviour

On **Photo / video**, **Quick image quality check** remains the default and uses the existing synchronous image-quality endpoint. Choose **Assessment job** to submit a JPEG/PNG or sampled MP4 frames through the job API. For MP4, a local preview checks duration/container/runtime support; after consent and submission, preparation progress counts extracted frames. It then shows actual multipart upload byte progress (or an indeterminate indicator), server queue/processing states and frame counts, completion and failures. Completed jobs load a matching result; unavailable measurements stay unavailable. Changing file/view/mode, withdrawing consent or leaving an unfinished assessment detaches it and attempts cancellation when the job ID is known.

**Retry assessment** reuses an uncertain creation key, resumes a known unfinished job, or creates a new key after a known server failure. HTTP errors, connection failures, stalled uploads and bounded processing timeouts are recoverable. Old replies cannot navigate to results or replace a new selection. Cancellation confirmation is shown only after a valid terminal server response.

The API now exposes the job routes. Image/video jobs are accepted with HTTP 202, polled and displayed after a matching HTTP 200 result. An older API that lacks these routes still produces a clear unavailable-service error; the client does not simulate progress or silently switch endpoints. Restart an already running API after updating backend code.

Server geometry uses [POST-20 definitions](../POST-20/README.md). By default, POST-22 uses the server MediaPipe package/model when present and otherwise completes jobs in quality-only mode. Missing server pose inference produces unavailable measurements and explicit reasons, not a failed upload or fabricated angles. The browser's local landmark preview and optional local image measurements are separate from server job results. See [server runtime configuration](../POST-22/README.md#configuration); no server MediaPipe installation is required for the upload integration tests.

## Processing boundary and responsibilities

POST-21 owns selection/validation, upload progress, job polling, cancellation, result presentation and local video sampling. POST-22 owns authoritative validation, job execution, status/result storage and cancellation/cleanup. POST-20 owns measurement definitions, units and interpretation. Test fixtures are synthetic protocol examples, not running server jobs or posture measurements.

Image jobs send the original JPEG/PNG. For a video job, the client decodes the selected local MP4 and sends sampled JPEG frames plus a manifest; the original video and audio are not transmitted. Consent is required before submission. UI wording describes this boundary. Preview and sampling do not create a job or upload data. Live camera frames are never sent through these routes.

## Implemented HTTP handoff

| Request                                       | Response and semantics                                                                                                                                                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/assessment-jobs`                | Multipart `manifest` JSON and either one `file` for an image or repeated `frames` for a video. Return 202 with a `MediaJob` only after all parts are validated and the job is accepted. A completed transfer is not a completed assessment. |
| `GET /api/v1/assessment-jobs/{jobId}`         | 200 with `MediaJob`. Poll serially at one-second intervals; never overlap polls. Stop on terminal state, invalid response or cancellation.                                                                                                  |
| `GET /api/v1/assessment-jobs/{jobId}/result`  | 200 with `MediaJobResult` only after completion. 409 `JOB_NOT_COMPLETED` otherwise; a missing/expired job returns 404. Match job/assessment IDs, view and media type before displaying a result.                                            |
| `POST /api/v1/assessment-jobs/{jobId}/cancel` | 200 with the authoritative snapshot. Queued/processing jobs become `cancelled`; repeating cancellation is safe. If completion or failure won the race, return that terminal state unchanged.                                                |

`clientRequestId` is generated once per selected file/view/submission. An explicit retry after an uncertain creation response reuses it and the identical payload. The server compares the manifest and binary content: matching requests return the original job, including a terminal one; different content under the same key returns 409 `REQUEST_KEY_CONFLICT`. A new attempt after a known failure/cancellation gets a new key. POST-22 retains jobs/results/keys in process memory, with a default terminal-job TTL of 3600 seconds and a default retained terminal-job cap of 200. API restart clears this state. These fields do not provide authentication or ownership; durable storage remains outside POST-21.

States are `queued`, `processing`, `completed`, `failed` and `cancelled`. A fast job may skip observable intermediate states. A queued job has zero processed frames; only completed jobs expose `assessmentId`, and only failed jobs expose an error. `processedFrames` counts evaluated frames, including unusable ones, and must stay between zero and `totalFrames`; completion requires equality. Counts cannot decrease. Terminal states cannot transition again. A completed job may still have no usable posture measurements; completion means the requested processing finished.

HTTP errors include 403 consent required, 413 size/count limit, 415 unsupported media, 422 invalid/undecodable media or manifest, 409 conflicting retry, 404 unknown job, 429 throttled and 5xx service failure. They use the shared `{code, message, details}` envelope. Job failures use `{code, message}` in the snapshot. The client does not silently fall back to the synchronous endpoint when a jobs route is unavailable or fabricate progress from a timer.

## Sampling and limits

These are implemented engineering defaults, not medically validated parameters. Image limits are 10 MiB and 25 megapixels. Client video limits are 100 MiB, 60 seconds and 3840 × 2160 pixels maximum source area; the browser must actually decode the MP4 codec. The server validates the submitted metadata and JPEG frames, not the original MP4. MP4 extension/MIME alone does not establish codec support.

The client checks for an ISO BMFF `ftyp` box within the first 64 KiB, then loads actual video metadata. Renamed non-MP4 files, unknown/infinite duration, excessive duration/area and decoding failures are rejected. Unusual MP4 layouts with a later header require re-export. Codec availability depends on the browser/Electron build and OS; H.264 MP4 is the tested baseline, not a promise that every MP4 codec works. Preview is muted by default, uses local object URLs and releases its player on navigation or file changes. Local preview/sampling alone is not server assessment and does not save history.

For duration `D` milliseconds, choose `N = min(30, max(1, ceil(D / 1000)))`. Target times are `(i + 0.5) × D / N` for `i = 0..N-1`: this covers the entire clip rather than truncating its end when the frame cap is reached. One-frame clips use the midpoint. Reject unknown, infinite, zero or excessive duration. The sampling version is `uniform-midpoints-v1`.

Each descriptor carries a zero-based index, safe filename `frame-000.jpg`, target time, actual media time reported after seek, and encoded width/height. Require sequential unique indices/filenames, strictly increasing times within `[0, D)`, and one matching multipart JPEG per descriptor. Browser-reported seek times are media positions, not guaranteed forensic frame timestamps. They are unrelated to live `PoseFrame.timestampMs` (`performance.now()`).

Resize proportionally without upscaling, using at most 1280 pixels on the long side. Encode JPEG with an initial quality of 0.85; cap each encoded frame at 512 KiB and total frame bytes at 15 MiB. If bounded encoding cannot meet the limit, report an error. Record source and encoded sizes so processing can use the correct geometry. Temporary canvases, object URLs and decoder resources are released on success, error or cancellation. Extraction runs serially with cancellation/seek timeouts and yields to the UI between frames.

Implemented encoding tries JPEG qualities 0.85, 0.70, 0.55 and 0.40 before reporting an oversized frame. Metadata, seeks and encodes have ten-second deadlines; the whole sampling operation has a two-minute limit. Extraction yields between frames. Preparation cancellation sends nothing. If creation fails without a confirmed job ID, an explicit retry reuses the prepared JPEG blobs, manifest and request key; it does not resample different bytes under that key. Once a job is accepted, temporary frame blobs are released; a known failed/cancelled job starts fresh on retry.

Each capture waits for the requested [seek to complete](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seeked_event). Buffered data or an initially false `seeking` flag can still refer to the previous frame; neither is used as a shortcut. A delayed-seek regression verifies that no previous-position pixels are captured.

JSON Schema validates individual object shapes and state-specific fields. Cross-field rules (count equality, unique/sequential frames, times below duration, source area, payload bytes and result/request correspondence) must also be enforced by the client and server; draft-07 cannot express every such comparison. UTC timestamps must be real calendar times, not just match the lexical schema pattern.

## Result and cancellation behaviour

Result frames preserve input indices, times and encoded sizes. Measurement keys/units come from POST-20; POST-21 does not invent a healthy/unhealthy verdict. Unavailable values are `null` with `available: false`, never a placeholder zero. Quality and reasons remain visible even when the measurement list is empty. Image results contain one frame at index/time zero.

Before the first upload byte, preparation is shown separately from upload progress. Actual transport byte events provide upload progress; an unknown total produces an indeterminate indicator. After acceptance the client shows the server job state and counts. Client limits are 30 seconds without upload progress, 15 seconds per status request and five minutes waiting for processing, then a recoverable timeout. Polling stops while detached; old replies cannot overwrite a newer selection after async body parsing.

On file/view change, consent withdrawal, departure or explicit Cancel, invalidate the local operation, abort transfer/polls and request cancellation when a job ID is known. If creation returns late with an ID, cancel that original job without touching a newer one. An aborted upload may already have reached the server; unknown-job cleanup/expiry is a POST-22 responsibility. A lost cancel response is not confirmation of server cancellation, and cancellation does not imply deletion of completed results. Ownership and durable cleanup are coordinated with POST-25.

## Acceptance and verification

| POST-21 criterion                                    | Implementation and evidence                                                                                                                                                         |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supported media is linked to a job                   | Real JPEG, PNG and MP4 requests return 202; status/result IDs match in `media-jobs-api.spec.ts`.                                                                                    |
| Queue/processing/completed/failed states are visible | Real job polling reaches results; `media-jobs.spec.ts` controls timing to cover intermediate states, failure and retry. Fast jobs can skip observable states.                       |
| Video frames use the processing-service format       | Real H.264 decoding and JPEG multipart checks in `video-sampling.spec.ts`; the real API accepts the sampled frames and preserves their positions/dimensions.                        |
| Errors and cancellation are clear                    | Real server rejection of a mismatched file and a real cancel request in `media-jobs-api.spec.ts`; lifecycle tests cover network failures, timeouts, late replies and input changes. |

The real cancellation test pauses only client poll timers. The server runs normally: if processing finishes first, the client displays that terminal outcome and discards the result locally, rather than claiming that server processing stopped.

From the repository root, after the documented tool/dependency/asset setup:

```text
npm --prefix apps/client run test:e2e -- e2e/media-jobs-api.spec.ts e2e/media-jobs.spec.ts e2e/video-sampling.spec.ts e2e/uploads.spec.ts
```

The command starts/reuses local Vite and FastAPI. `media-jobs-api.spec.ts` uses real HTTP without route replacement; the other files retain controlled responses for deterministic timing/failure checks. No paid service or external media upload is involved. A server pose model is optional: tests accept valid measurements or honest unavailable values, not a particular accuracy result.

For the packaged Windows Desktop path, start the API, build the client and run:

```powershell
npm --prefix apps/client run build
$env:POSTERYS_SMOKE_API = '1'
npm --prefix apps/client run test:desktop
Remove-Item Env:POSTERYS_SMOKE_API
```

The existing smoke command checks sessions and synchronous image quality, then creates real image/video jobs from `posterys://app`, polls and renders their matching results. Its JSON summary reports the media types, frame counts and pipeline versions. Native macOS verification and physical-camera accuracy are outside this upload check.

**31 December 2026 verification:** 176 client unit/contract tests and all 28 selected browser scenarios passed, including the five real job-API cases. Type checking and production build passed. The extended Windows Desktop smoke passed session lifecycle, synchronous image quality and real image/video jobs (one image frame and three MP4 frames). The API suite passed 30 tests on the integrated backend. This environment used the honest server quality-only fallback because Python MediaPipe was not installed; server angle accuracy was not evaluated.

A follow-up seek-synchronization fix passed 177 client unit/contract tests, type checking/build and ten repeated real-MP4 colour/position checks. Its regression reproduces the previous-frame race that appeared intermittently in Linux CI.

## Files and earlier verification

- [TypeScript types](../../contracts/media-jobs.ts) and [JSON Schema](../../contracts/media-jobs.schema.json).
- [Synthetic request/status/result examples](../../fixtures/media-jobs.json).
- Contract tests: `npm --prefix apps/client test -- src/tests/media-jobs-contract.test.ts`.
- Lifecycle/response/transport tests: `npm --prefix apps/client test -- src/tests/media-job-request.test.ts src/tests/job-upload.test.ts`.
- Video sampling tests: `npm --prefix apps/client test -- src/tests/video-sampling.test.ts`.
- Client implementation: `apps/client/src/features/media/` owns transport, job lifecycle, response validation, state/progress and result presentation; `AssessmentPage.tsx` and `ResultsPage.tsx` connect the flow to navigation.

Local verification on 28 December 2026: 148 client unit/contract tests passed; 16 selected browser scenarios passed, including the existing image-quality API path and controlled job-route responses. Type checking and production build passed. A packaged Electron check at `posterys://app` also passed: real image-quality upload returned 201, and controlled job HTTP responses reached completion without renderer errors. These checks do not establish compatibility with a real POST-22 job implementation.

The MP4 increment passed 169 client tests and 23 selected browser scenarios. Seven video scenarios were repeated after preview-lifecycle updates: real H.264 decoding produced distinct red/green/blue samples across `fixtures/sampling-colours.mp4`; multipart inspection confirmed that only JPEGs and metadata were sent; cancellation, late encoder callbacks and invalid/truncated inputs were checked. Packaged Electron decoded the same MP4, submitted three JPEGs to controlled HTTP job replies, reached results and released the previous player on navigation without renderer errors. No physical-camera or real job-server assessment is claimed by these video checks.

The 28 December results above precede the backend integration. The current client and POST-22 share routes, multipart names, limits and lifecycle semantics; real API scenarios now verify that connection. This engineering verification does not establish medical accuracy, server-model availability on every installation, or additional team/supervisor approval.
