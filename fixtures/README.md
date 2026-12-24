# Shared integration fixtures

These fixtures allow parallel work before the full camera/analyzer/session pipeline is available. They are synthetic examples, not validated posture measurements or benchmark evidence.

- `pose-front.json`: 33 synthetic front-view points with synthetic world coordinates. `source: fixture` and pipeline identity make this explicit. Useful for shape and geometry tests, not a healthy-posture reference.
- `camera-events.json`: the ordered start, pause, resume, stop and denial handoff.
- `assessment-no-data.json`: an unavailable analyzer result; missing measurements stay null.
- `session-summary.json`: an example with only unknown time and no fabricated assessment.
- `frame-quality-usable.json`: an acceptable seated camera quality response with all four checks passing.
- `frame-quality-unusable.json`: an unsuitable camera quality response with blocking/warning reasons, recovery hints, and the non-medical disclaimer.

The camera screen's **Try sample image** action is different: it runs the real MediaPipe model against Google's downloaded sample. It does not load these JSON fixtures.

Validate shared fixtures with `cd apps/client` then `npm test`. Change fixtures through the same review as their contracts.
