# POST-14 — Live posture assessment

Owner: Zhanel Samatova. This increment adds experimental front-view calibration and posture comparison to Camera lab. It uses the local MediaPipe pose stream from POST-15. The result describes a change from the user's chosen reference; it is not a diagnosis or a validated measure of posture health.

## What works

1. The pose worker produces a `PoseFrame` from the camera.
2. `geometry.ts` uses the nose and both shoulders to calculate the shoulder-line angle and the horizontal and vertical nose offsets relative to the shoulder midpoint. Offsets are divided by the shoulder span.
3. `CalibrationCollector` accepts complete, stable observations. The initial settings require at least 15 observations over 3 seconds; invalid or unstable observations reset the candidate. The reference uses medians.
4. `analyzePosture` compares each front-view frame with the reference and returns `WITHIN_REFERENCE`, `DEVIATION` or `NO_DATA`, with measurements and a reason when applicable.
5. `useAssessment` connects calibration and analysis to the Camera lab controls and status display.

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

1. Select **Front view**, start the camera and keep your face and both shoulders visible.
2. Wait for **Pose detected**, then select **Calibrate**. Sit in your usual position until **Reference ready** appears.
3. Observe **Within your reference** or **Change from your reference detected** as you move. **NO DATA** means the required input is unavailable or the reference is not ready.
4. Use **Calibrate again** to replace the reference, or **Stop** to release the camera.

For a TypeScript check, run `npm run check` in `apps/client`. The API can remain offline for this local workflow.

## Code and handoffs

- [Geometry](../../apps/client/src/features/assessment/geometry.ts): front-view measurements and visibility checks.
- [Calibration](../../apps/client/src/features/assessment/calibration.ts): stable observations and reference construction.
- [Analyzer](../../apps/client/src/features/assessment/analyzer.ts): per-frame comparison and reason codes.
- [React hook](../../apps/client/src/features/assessment/useAssessment.ts) and [Camera lab](../../apps/client/src/pages/CameraPage.tsx): UI integration.
- [Shared types](../../contracts/types.ts): draft `PoseFrame` and `AssessmentResult` contracts.
- [Session API scaffold](../../apps/api/app/sessions/README.md): local create, read and finish endpoints with in-memory storage.

Live frames and landmarks stay on the client. Session summaries are stored only in API process memory. The camera UI is not yet connected to session endpoints. Coordinate detector output with Almat and quality rules with Diana before changing the shared contracts.

## Limits and deployment

- Only front-view head and shoulder measurements are implemented. Side view and full-body assessment are planned.
- Visibility, calibration and deviation thresholds are experimental. Per-frame results can fluctuate; accuracy and usability still need evaluation.
- Local development needs no deployment. For a shared preview, build the client with `npm run build` after asset setup and serve it over HTTPS; browser camera access requires a secure context (or localhost). Configure and review hosting with the team before publishing.
- Client session integration, authentication, durable storage and server-side media processing remain to be implemented and agreed with the team.
