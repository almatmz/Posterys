# Shared integration fixtures

These fixtures allow parallel work before the full camera/analyzer/session pipeline is available. They are synthetic examples, not validated posture measurements or benchmark evidence.

- `pose-front.json`: 33 synthetic front-view points with synthetic world coordinates. `source: fixture` and pipeline identity make this explicit. Useful for shape and geometry tests, not a healthy-posture reference.
- `camera-events.json`: the ordered start, pause, resume, stop and denial handoff.
- `assessment-no-data.json`: an unavailable analyzer result; missing measurements stay null.
- `session-summary.json`: an example with only unknown time and no fabricated assessment.
- `frame-quality-usable.json`: an acceptable seated camera quality response with all four checks passing.
- `frame-quality-unusable.json`: an unsuitable camera quality response with blocking/warning reasons, recovery hints, and the non-medical disclaimer.
- `media-jobs.json`: proposed POST-21 image/video manifests, alternative job-state snapshots and synthetic frame results. Failed/cancelled snapshots are alternatives, not transitions after completion. `exampleAngle` is a test key, not a POST-20 measurement definition. See the [handoff proposal](../docs/POST-21/README.md).
- `sampling-colours.mp4`: original silent 320 × 240 H.264/MP4 test clip generated with a canvas and Chromium MediaRecorder for POST-21. Approximately 2.835 seconds of red, green and blue sections. Browser tests verify that extraction reaches different parts of the clip and uploads JPEG frames only. Contains no people or audio; it is not posture-validation data.

The camera screen's **Try sample image** action is different: it runs the real MediaPipe model against the bundled `public/samples/reference_pose.webp`. It does not load these JSON fixtures. Google's downloaded JPEG remains an upload-test input.

Validate shared fixtures with `cd apps/client` then `npm test`. Change fixtures through the same review as their contracts.
