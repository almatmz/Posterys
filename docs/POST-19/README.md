# POST-19 — Frame-quality gate and camera recovery hints

Owner: Diana Sabulla Ziyadullakyzy. This increment adds structured frame-quality checks for person visibility, frame coverage, lighting, and camera position, together with a UI-consumable quality response, actionable recovery hints, and representative test cases.

## What works

1. **Person visibility checks** detect missing subjects (`NO_PERSON_DETECTED`), occluded or low-visibility required landmarks (`REQUIRED_LANDMARKS_OCCLUDED`), and marginal tracking confidence (`LOW_LANDMARK_CONFIDENCE`).
2. **Frame coverage checks** flag low resolution below `320 × 320` (`LOW_RESOLUTION`), out-of-frame/clipped landmarks (`SUBJECT_CLIPPED`), border proximity (`NEAR_FRAME_EDGE`), subject distance (`SUBJECT_TOO_FAR`, `SUBJECT_TOO_CLOSE`), and incomplete lower-body framing in full-body photo preview (`FULL_BODY_NOT_IN_FRAME`).
3. **Lighting checks** sample grayscale luminance and contrast locally on-device (`lighting-sampler.ts`, Rec. 601 luminance matching Pillow's `convert("L")` in `apps/api/app/media/validation.py`) without uploading any camera frames, identifying `TOO_DARK`, `LOW_LIGHT`, `OVEREXPOSED`, `BRIGHT_FRAME`, `LOW_CONTRAST`, and `LIMITED_CONTRAST`.
4. **Camera position checks** detect off-center framing (`SUBJECT_OFF_CENTER`), camera height placement (`CAMERA_TOO_LOW`, `CAMERA_TOO_HIGH`), extreme tilt (`CAMERA_TILTED`), oblique/sideways angles in front view (`CAMERA_ANGLE_OBLIQUE`), inverted orientation (`CAMERA_ANGLE_INVERTED`), and unsupported views during seated front-view monitoring (`UNSUPPORTED_CAMERA_VIEW`).
5. **Quality-gated live assessment**: on **Monitor**, `UNUSABLE` frames block calibration collection, reset filter history, clear any previous green `GOOD POSTURE` state to `NO DATA`, and show clear warnings and adjustment hints. `DEGRADED` frames warn the user what to adjust while allowing tracking to continue.
6. **Consistent warnings across screens**: **Photo / video** runs local preview quality checks before upload, and **Results** maps server quality reason codes to the same human-readable warnings and recovery hints.
7. **Non-medical framing**: quality warnings and disclaimers explicitly state that checks evaluate visibility, framing, lighting, and position for reference-based posture tracking only, and do not provide a medical diagnosis.

## Coordinated quality thresholds (experimental baseline)

These starting thresholds align `apps/client/src/features/quality/frame-quality.ts`, `apps/client/src/features/assessment/geometry.ts`, and `apps/api/app/media/quality.py`. They are engineering defaults coordinated for team review and evaluation, not clinically validated limits.

| Category | Metric | Degraded (`WARN`) | Unusable (`FAIL`) | Reason code(s) |
| --- | --- | --- | --- | --- |
| Person visibility | Pose detected | — | No pose | `NO_PERSON_DETECTED` |
| Person visibility | Required landmark visibility (nose, shoulders) | `< 0.72` | `< 0.60` | `LOW_LANDMARK_CONFIDENCE`, `REQUIRED_LANDMARKS_OCCLUDED` |
| Frame coverage | Frame dimensions | — | `< 320 px` width or height | `LOW_RESOLUTION` |
| Frame coverage | Required landmark coordinates | Within `0.04` of border | Outside `[0, 1]` | `NEAR_FRAME_EDGE`, `SUBJECT_CLIPPED` |
| Frame coverage | Seated shoulder span / frame width | `< 0.16` or `> 0.75` | `< 0.10` or `> 0.85` | `SUBJECT_TOO_FAR`, `SUBJECT_TOO_CLOSE` |
| Frame coverage | Full-body lower landmarks (hips, knees, ankles) | Any missing/clipped | — | `FULL_BODY_NOT_IN_FRAME` |
| Lighting | Mean grayscale brightness (`0–255`) | `< 35` or `> 220` | `< 20` or `> 245` | `LOW_LIGHT`, `BRIGHT_FRAME`, `TOO_DARK`, `OVEREXPOSED` |
| Lighting | Grayscale contrast std dev | `< 25` | `< 10` | `LIMITED_CONTRAST`, `LOW_CONTRAST` |
| Camera position | Horizontal shoulder-midpoint offset from `0.5` | `> 0.22` | `> 0.34` | `SUBJECT_OFF_CENTER` |
| Camera position | Vertical placement (`nose.y`, `shoulderMidY`) | `nose.y < 0.08`, `nose.y > 0.65`, or `shoulderMidY > 0.84` | `nose.y >= shoulderMidY` | `CAMERA_TOO_LOW`, `CAMERA_TOO_HIGH`, `CAMERA_ANGLE_INVERTED` |
| Camera position | Front-view shoulder roll | `> 35°` | — | `CAMERA_TILTED` |
| Camera position | Front-view horizontal shoulder / head-to-shoulder pixel ratio | `< 0.55` | `< 0.35` | `CAMERA_ANGLE_OBLIQUE` |
| Camera position | Seated camera view | — | `view !== 'front'` | `UNSUPPORTED_CAMERA_VIEW` |

## Contract and code handoffs

- [Shared TypeScript types](../../contracts/types.ts) and [JSON Schema](../../contracts/posterys.schema.json): `FrameQualityAssessment`, `QualityCheckSummary`, `QualityIssue`.
- [Shared fixtures](../../fixtures/frame-quality-usable.json) and [unusable fixture](../../fixtures/frame-quality-unusable.json): representative acceptable and unacceptable quality responses.
- [Frame-quality engine](../../apps/client/src/features/quality/frame-quality.ts): `evaluateFrameQuality`, `DEFAULT_FRAME_QUALITY_THRESHOLDS`, `QUALITY_REASON_CATALOG`, `describeQualityReason`, `NON_MEDICAL_QUALITY_DISCLAIMER`.
- [Local lighting sampler](../../apps/client/src/features/quality/lighting-sampler.ts): `sampleFrameLighting`, `computeLightingMetricsFromRgba`.
- [UI component](../../apps/client/src/features/quality/QualityPanel.tsx): accessible status badge, 4-check summary grid, warnings/recovery hints, and non-medical disclaimer.
- [Monitor integration](../../apps/client/src/pages/CameraPage.tsx), [assessment gate](../../apps/client/src/features/assessment/useAssessment.ts), [pose hook](../../apps/client/src/features/pose/usePose.ts), [photo preview](../../apps/client/src/features/media/ImagePreview.tsx), and [results view](../../apps/client/src/pages/ResultsPage.tsx).

## Verification

From `apps/client`:

```text
npm run check
npm test
npm run build
npm run test:e2e
```

From the repository root:

```text
uv run --directory apps/api pytest
```

Automated coverage includes:

- `apps/client/src/tests/frame-quality.test.ts`: acceptable view, person visibility failures, resolution/clipping/distance coverage cases, pixel lighting sampler & brightness/contrast thresholds, camera position/angle cases, recovery hints, non-medical wording checks, and JSON Schema validation.
- `apps/client/src/tests/contracts.test.ts`: schema validation of `frame-quality-usable.json`, `frame-quality-unusable.json`, live evaluator output, and rejection of inconsistent `status`/`suitableForAssessment` pairs.
- `apps/api/tests/test_media_quality.py`: API unit and route tests for usable, dark, overexposed, low-light, low-contrast, and low-resolution images.
- `apps/client/e2e/frame-quality.spec.ts`: browser E2E walkthrough covering acceptable -> off-center warning -> unusable no-pose blocking (clearing green `GOOD POSTURE`) -> recovery, plus uploaded dark-image recovery hints on Results.
