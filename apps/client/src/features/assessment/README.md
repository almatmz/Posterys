# Live assessment feature (Zhanel)

This is the home for local posture analysis and calibration. Front-view geometry, a calibration collector, a first-pass posture analyzer and a React hook connecting them to the live camera are implemented as experimental drafts.

## Planned modules

- `geometry.ts` — initial front-view image-space measurements from landmarks. Formulas and the 0.6 visibility threshold are experimental and need team review.
- `calibration.ts` — collect complete/stable observations and calculate a median session reference. The default 3-second, 15-observation and stability settings remain experimental until evaluated.
- `analyzer.ts` — compare one front-view `PoseFrame` against a calibration reference and return the shared `AssessmentResult`. Experimental thresholds still need evaluation.
- `useAssessment.ts` — collect a calibration from live camera frames and apply the analyzer to subsequent frames. Still-image samples are not reported as live assessments.

Use shared types from `contracts/types.ts`; do not create competing copies of `PoseFrame` or `AssessmentResult`. Input fixtures are in `fixtures/`. Keep live frames and per-frame landmarks on-device; this module must not upload them.

Before coding, agree with Almat on the detector output and with Diana on quality/coverage rules. Keep missing or unreliable measurements as unavailable and return `NO_DATA` when required input is insufficient.

## POST-17 live processing

`smoothing.ts` contains the time-based live filter and sensitivity presets. The original `analyzePosture` remains the unsmoothed baseline. `useAssessment` resets filter history on reference or sensitivity changes and on missing camera input. Session sensitivity synchronization is in `features/session/useSensitivitySync.ts`. See [POST-17](../../../../../docs/POST-17/README.md) for behaviour and verification.
