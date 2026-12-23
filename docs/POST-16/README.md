# POST-16 — Media upload and results scaffold

This increment adds the first image-based assessment workflow to the shared Web/Desktop client and FastAPI service. It is a scaffold for later pose-analysis work; it does not provide a posture diagnosis or a server-side posture score.

## What works

1. The client accepts JPEG and PNG images and explains unsupported formats or files over the 10 MB limit.
2. Before submission, the browser displays the selected image and runs the existing MediaPipe model locally to show person detection and visible-landmark information.
3. The image is sent to the API only when the user checks the processing-consent box and submits it.
4. `POST /api/v1/assessments/images` validates and decodes the image, checks its dimensions, and returns an initial image-quality assessment and placeholder analysis result.
5. Uploaded image bytes are processed in memory by this endpoint and are not persisted.
6. Selecting another file, changing the view or withdrawing consent invalidates the result. Leaving Photo / video cancels a pending request; a completed result remains available on Results during navigation in the current app run. Late responses cannot populate a newer selection or clear its loading state.
7. A request times out after 30 seconds, with an error and a usable Analyze image button for retry. Failed or malformed API responses produce recoverable errors.

## Run locally

Use the [Web/Desktop setup instructions](../web-desktop-scaffold.md) to start the API and client. Open **Photo / video**, select or drop a JPEG/PNG, review the local preview, select the view, grant consent and select **Analyze image**. A successful request opens **Results**. Decode failures and images over 25 megapixels are rejected before submission. The [POST-18 update](../web-desktop-scaffold.md#post-18-camera-integration-and-interface) documents the new layouts.

The API contract is documented in [media-assessment-contract.md](media-assessment-contract.md). FastAPI also publishes the generated request and response schemas at `/docs` while the API is running.

## Code and handoffs

- [Assessment page](../../apps/client/src/pages/AssessmentPage.tsx), [Results page](../../apps/client/src/pages/ResultsPage.tsx) and [media provider](../../apps/client/src/features/media/MediaAssessmentProvider.tsx): upload controls, checks, local preview and shared in-memory result.
- [Image request lifecycle](../../apps/client/src/features/media/image-assessment-request.ts): abort handling, response validation, stale-response protection and timeout.
- [Media API routes](../../apps/api/app/media/routes.py): image assessment endpoint.
- [File validation](../../apps/api/app/media/validation.py): supported formats, content checks, decoding and size limits.
- [Image quality checks](../../apps/api/app/media/quality.py): initial dimensions, brightness, contrast and edge-detail heuristics.
- [API data models](../../apps/api/app/media/contracts.py) and [shared client types](../../contracts/types.ts): request/result handoff.
- [Detailed contract and quality baseline](media-assessment-contract.md): input limits, fields and initial thresholds.

## Verification

Run `npm test` and `npm run test:e2e` from `apps/client`. Unit tests deliberately simulate a transport that ignores abort, slow JSON parsing, late failures, timeout/retry and invalid responses. Browser tests change the file while an upload is pending, check that new file selection requires fresh consent, and verify cancellation on view/consent/navigation changes. They also exercise a real local API upload and a timeout using the browser's virtual clock.

Manual check: select a sample JPEG/PNG, grant consent and submit. While the request is pending, select another file; the previous request must not show a result or error for the new file. Grant consent again and submit the new selection. With an unreachable or stalled API, expect a network error or a timeout within 30 seconds and a working retry button.

## Limits and next integration

- JPEG and PNG are supported; MP4 video is not supported in this increment.
- The maximum upload is 10 MB and the maximum decoded image size is 25 megapixels.
- Image-quality thresholds are experimental heuristics and have not been validated against a representative image set.
- The browser's visible-landmark ratio is informational only; it is neither a posture score nor a validated measure of full-body coverage.
- The API currently returns `personVisibility: NOT_EVALUATED` and analysis state `NO_DATA`. Server-side pose inference and posture measurements are not connected.
- This endpoint does not persist the uploaded image or assessment result.
- Client cancellation stops waiting and requests transport abort. The server may already have received or processed the image; cancellation does not undo completed server work. Choosing a new file resets consent, while a timeout permits retrying the same selection with the existing consent.

The next integration can connect a reviewed assessment model to the shared result contract while preserving explicit upload consent and the current quality/failure states.
