# POST-20 — Full-body measurements

## Scope

The existing MediaPipe model supplies landmarks. `analyzeFullBody` calculates
2D image-plane angles in pixels corrected for image aspect ratio. No model
weights are trained or changed. This is descriptive feedback, not a diagnosis.

| Metric | View | Definition |
| --- | --- | --- |
| Shoulder / pelvic tilt | Front | Signed line angle to image horizontal, degrees, [-90, 90) |
| Torso lean | Front | Shoulder midpoint relative to hip midpoint, angle from image vertical |
| Elbow angle | Front or side | Angle between shoulder–elbow and wrist–elbow in the image |
| Knee angle | Side | Angle between hip–knee and ankle–knee in the image |
| Foot image angle | Side | Absolute heel-to-toe line angle to image horizontal |

These are projected angles. Camera roll, perspective, occlusion and incorrect
landmarks affect them. A side view does not guarantee both legs are visible.
The foot angle is not a clinical ankle angle. Threshold 0.6 is an engineering
default, not a measured probability of accuracy. Missing or invalid points
produce an unavailable metric with a reason. AVAILABLE means all applicable
metrics for the selected view are available.

## Integration

- `apps/client/src/features/assessment/full-body.ts` exports the pure calculator.
- `full-body-reference.ts` builds a median reference from stable same-view
  observations and compares available metrics. It is an opt-in utility;
  the existing seated live monitor remains unchanged.
- The selected photo is processed locally by the existing pose runtime.
  The Results page displays measurements after the local quality gate.
- The explicit Validate button sends only derived measurements to
  `POST /api/v1/assessments/full-body/validate`. The API validates and returns
  the result without saving it. It does not perform pose inference or accept
  raw frames. The existing image upload still requires its own consent.
- Almat can integrate the calculator with a full-body live view after agreeing
  camera framing and quality rules. Diana can consume the same result format
  for media processing. Server-side video inference remains POST-22.

## Verification

Run `npm run check`, `npm test`, and `npm run build` in apps/client.
Run `uv run --frozen --project apps/api pytest apps/api/tests -q` from the root.
Reference fixtures verify mathematical calculations, missing data and view
restrictions. Real-world accuracy has not been measured. Evaluate against
independently labelled images with consent, record per-metric angular error
and missing-data rate, and report camera/view conditions before claiming
improved accuracy.
