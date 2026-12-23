# POST-14 — Live posture assessment

Owner: Zhanel Samatova. This increment adds experimental front-view calibration and posture comparison to Monitor. It uses the local MediaPipe pose stream from POST-15. The result describes a change from the user's chosen reference; it is not a diagnosis or a validated measure of posture health.

## What works

1. The pose worker produces a `PoseFrame` from the camera.
2. `geometry.ts` uses the nose and both shoulders to calculate the shoulder-line angle and the horizontal and vertical nose offsets relative to the shoulder midpoint. Offsets are divided by the shoulder span.
3. `CalibrationCollector` accepts complete, stable observations. The initial settings require at least 15 observations over 3 seconds; invalid or unstable observations reset the candidate. The reference uses medians.
4. `analyzePosture` compares each front-view frame with the reference and returns `WITHIN_REFERENCE`, `DEVIATION` or `NO_DATA`, with measurements and a reason when applicable.
5. `useAssessment` connects calibration and analysis to the Monitor controls and status display.
6. Start camera creates a local session and calls `POST /sessions` after permission succeeds. Pause/Resume retain the session ID and reference. Stop, camera disconnect, switching to the sample or leaving Monitor end the session and clear the reference.
7. The Assessment session panel displays the server ID, counters, synchronization errors and a retry control. Local monitoring continues when the API is offline.

## Geometry units

Landmark `x` and `y` values are normalized by different image dimensions. Geometry uses `PoseFrame.imageSize` to convert them to pixels before calculating shoulder angles, distances and head offsets. Angles are in degrees; head offsets are divided by the pixel shoulder span. This preserves the same measurements for the same pixel-space pose in landscape, portrait and square frames, and under uniform image scaling.

Non-finite or non-positive frame dimensions produce unavailable measurements and `NO_DATA`. The visibility checks and experimental calibration/deviation thresholds continue to apply. Refresh the client and collect a new reference after updating the geometry calculations.

The geometry regression tests cover the known 1280 × 720 case (approximately 8.00 degrees rather than the previous 14.04), different aspect ratios, uniform scaling, invalid dimensions, coincident shoulders and unavailable head landmarks.

## Run locally

Use Node.js 22.12 or newer and npm. From the repository root:

```bash
cd apps/client
npm ci
npm run setup:assets
npm run dev
```

Open <http://127.0.0.1:5173/#camera>. Asset setup downloads the model and sample image and checks their SHA-256 hashes; it also copies the local WASM files. The camera requires browser permission. `Try sample image` demonstrates pose detection only; live calibration requires **Start camera**.

1. Start the camera and keep your face and both shoulders visible. The current Monitor flow uses a front view.
2. Wait for **Pose detected**, then select **Calibrate**. Sit in your usual position until **Reference ready** appears.
3. Observe **GOOD POSTURE** (Within the reference range) or **POSTURE CHANGED** as you move. Before calibration, the status is **REFERENCE NEEDED**; unreliable or stale input produces **NO DATA**. Measurements show signed changes from your reference.
4. Use **Pause** and **Resume camera** to retain the session and reference. Use **Renew reference** to replace the reference.
5. Use **Stop** to release the camera and submit the summary. Starting again creates a new session and requires a new reference.

For session synchronization, start the API from the repository root in another terminal:

```bash
uv sync --project apps/api --python 3.12 --locked
uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For a TypeScript check, run `npm run check` in `apps/client`. If the API is offline, camera processing remains local and the panel reports an unsynchronized session. Start the API and select **Retry synchronization**, including after Stop. Pending requests survive navigation within the app, but are lost on reload or app exit. A page-exit finish is best effort, not durable delivery.

## Session timing

- `assessedMs`: active time covered by a fresh `WITHIN_REFERENCE` or `DEVIATION` result.
- `unknownMs`: active time before calibration, with `NO_DATA`, or without a fresh result. A result expires 1,000 ms after its frame timestamp; gaps after expiry count as unknown.
- `deviationCount`: transitions into `DEVIATION`, rather than the number of frames. After a pause or unknown period, another deviation begins a new episode.
- Paused time is excluded from both duration counters. The panel shows it separately; it is not sent in the current API contract.

Finish freezes counters to whole milliseconds so retries send the same payload. Each new local session uses one `clientRequestId`, including retries after a creation timeout. Stop does not wait for the API; if creation finishes later, the controller sends the frozen summary to that ID. Older responses cannot replace a newer session in the panel. HTTP calls time out after 10 seconds and require an explicit retry after failure.

The pipeline identity includes `posterys-reference@0.2.0` (pixel-space geometry), the MediaPipe SDK version and model. The same identity is used by per-frame results and session creation.

## Code and handoffs

- [Geometry](../../apps/client/src/features/assessment/geometry.ts): front-view measurements and visibility checks.
- [Calibration](../../apps/client/src/features/assessment/calibration.ts): stable observations and reference construction.
- [Analyzer](../../apps/client/src/features/assessment/analyzer.ts): per-frame comparison and reason codes.
- [React hook](../../apps/client/src/features/assessment/useAssessment.ts) and [Monitor](../../apps/client/src/pages/CameraPage.tsx): UI integration. [POST-18](../web-desktop-scaffold.md#post-18-camera-integration-and-interface) adds device selection and interruption handling without changing these CV rules.
- [Shared types](../../contracts/types.ts): draft `PoseFrame` and `AssessmentResult` contracts.
- [Session API scaffold](../../apps/api/app/sessions/README.md): local create, read and finish endpoints with in-memory storage.
- [Session controller](../../apps/client/src/features/session/live-session.ts): lifecycle, timing, pending summaries and retry handling.

Live frames and landmarks stay on the client. Session summaries are stored only in API process memory. Coordinate detector output with Almat and quality rules with Diana before changing the shared contracts. The contracts remain drafts pending team review.

## Limits and deployment

- Only front-view head and shoulder measurements are implemented. Side view and full-body assessment are planned.
- Visibility, calibration and deviation thresholds are experimental. Per-frame results can fluctuate; accuracy and usability still need evaluation.
- Local development needs no deployment. For a shared preview, build the client with `npm run build` after asset setup and serve it over HTTPS; browser camera access requires a secure context (or localhost). Configure and review hosting with the team before publishing.
- Authentication, durable storage and server-side pose inference remain to be implemented and agreed with the team. A server restart loses sessions and retry keys; a lost session's finish returns 404 and remains visibly unsaved in the client.

## Verification

`npm test` covers geometry, calibration, session timing, delayed creation, frozen finish retries and HTTP failures. `npm run test:e2e` uses a simulated camera and the local API to check Start/Stop, Pause/Resume, navigation, offline retry and late responses. One test supplies stable synthetic pose frames to verify reference retention and reset; the separate sample test still runs actual MediaPipe inference. These checks do not establish real-camera accuracy.

Manual check: start the API and Web or Desktop client, calibrate, pause/resume (same ID/reference), stop (Session finished), then start again (new ID, Calibrate required). Stop the API and verify that local camera controls still work and that synchronization errors are visible. Restart the API and retry; sessions that were already created before its restart cannot be recovered by this in-memory scaffold.
