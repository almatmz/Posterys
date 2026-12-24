# POST-17 — Live posture assessment and calibration

Owner: Zhanel Samatova. This increment extends POST-14's front-view seated reference workflow. It uses the local pose stream from POST-15/18. The camera and landmarks remain on the device.

## Behaviour

- Start the camera, wait for pose detection and select **Calibrate**. Hold a comfortable reference position with the face and both shoulders visible. The collector requires at least 3 seconds and 15 stable observations. Invalid, unstable or interrupted input restarts collection.
- **Renew reference** replaces the reference after camera movement or a change of position. Pause/Resume retain a completed reference; Stop or a new session clears it.
- The analyzer compares shoulder angle and head offsets with the reference. The live path applies a time-based exponential moving average (250 ms time constant). Missing input clears the filter immediately; a gap over one second starts a new filter sequence.
- Low, Normal and High sensitivity scale the experimental thresholds by 1.5, 1 and 0.75 respectively. Normal uses 6 degrees, 0.12 horizontal and 0.15 vertical shoulder spans. The UI shows the active limits and a reason for a detected change.
- These signals describe changes from a user-selected reference. They do not establish medical health or diagnosis. The live pipeline identifies itself as `posterys-reference@0.3.0` plus detector identity. The unsmoothed `analyzePosture` remains available as the B0 comparison baseline. Filtering can delay feedback; measured performance and held-out evaluation remain pending.

## Session settings

The existing local session API creates and finishes sessions. `GET /sessions/{id}/settings` returns the sensitivity, and `PUT /sessions/{id}/settings` accepts `{"sensitivity":"low"|"normal"|"high"}` as a JSON object. Unknown IDs return 404, invalid inputs 422, and changes after finish 409. The client serializes settings updates and reports synchronization failures. Settings and summaries live in API process memory and reset on restart. No live images or landmarks are submitted. Authentication and durable history are later work.

## Verification

From the repository root start the API and client in separate terminals as described in [POST-14](../POST-14/README.md). Open Monitor, calibrate, move your head or shoulders, return to the reference and change sensitivity. Check that occlusion yields NO DATA, renew after moving the camera, then verify Pause/Resume and Stop. Physical-camera acceptance is still required on the team's reference hardware.

Run `npm run check` and `npm test` in `apps/client`. Run `uv run --frozen --project apps/api pytest apps/api/tests -q` from the repository root. Automated tests cover smoothing, missing input, threshold presets, session settings validation, CORS and lifecycle.
