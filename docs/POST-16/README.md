# POST-16 — Media upload and results scaffold

This increment adds the first image-based assessment workflow to the shared Web/Desktop client and FastAPI service. It is a scaffold for later pose-analysis work; it does not provide a posture diagnosis or a server-side posture score.

## What works

1. The client accepts JPEG and PNG images and explains unsupported formats or files over the 10 MB limit.
2. Before submission, the browser displays the selected image and runs the existing MediaPipe model locally to show person detection and visible-landmark information.
3. The image is sent to the API only when the user checks the processing-consent box and submits it.
4. `POST /api/v1/assessments/images` validates and decodes the image, checks its dimensions, and returns an initial image-quality assessment and placeholder analysis result.
5. Uploaded image bytes are processed in memory by this endpoint and are not persisted.

## Run locally

Use the [POST-15 Web/Desktop setup instructions](../web-desktop-scaffold.md) to start the API and client. Open the client and choose **Photo assessment**. Select a JPEG or PNG, review the local preview, select the view, grant consent, and submit to see the API result.

The API contract is documented in [media-assessment-contract.md](media-assessment-contract.md). FastAPI also publishes the generated request and response schemas at `/docs` while the API is running.

## Code and handoffs

- [Assessment page](../../apps/client/src/pages/AssessmentPage.tsx): upload controls, client-side checks, local preview and results display.
- [Media API routes](../../apps/api/app/media/routes.py): image assessment endpoint.
- [File validation](../../apps/api/app/media/validation.py): supported formats, content checks, decoding and size limits.
- [Image quality checks](../../apps/api/app/media/quality.py): initial dimensions, brightness, contrast and edge-detail heuristics.
- [API data models](../../apps/api/app/media/contracts.py) and [shared client types](../../contracts/types.ts): request/result handoff.
- [Detailed contract and quality baseline](/media-assessment-contract.md): input limits, fields and initial thresholds.

## Limits and next integration

- JPEG and PNG are supported; MP4 video is not supported in this increment.
- The maximum upload is 10 MB and the maximum decoded image size is 25 megapixels.
- Image-quality thresholds are experimental heuristics and have not been validated against a representative image set.
- The browser's visible-landmark ratio is informational only; it is neither a posture score nor a validated measure of full-body coverage.
- The API currently returns `personVisibility: NOT_EVALUATED` and analysis state `NO_DATA`. Server-side pose inference and posture measurements are not connected.
- This endpoint does not persist the uploaded image or assessment result.

The next integration can connect a reviewed assessment model to the shared result contract while preserving explicit upload consent and the current quality/failure states.
