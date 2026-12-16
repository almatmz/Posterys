# Media assessment scaffold

Status: initial implementation; thresholds are experimental.

## Supported input

- JPEG and PNG images (`.jpg`, `.jpeg`, `.png`)
- Maximum upload size: 10 MB
- Maximum decoded size: 25 megapixels
- MP4 video is not supported in this initial slice

The client checks the file extension and size for quick feedback. The API also checks the extension, content signature, MIME type, image decoding, and decoded dimensions.

## Request

`POST /api/v1/assessments/images`

Content type: `multipart/form-data`

Fields:

- `file`: the selected JPEG or PNG image
- `view`: `front` or `side`
- `consent_to_process`: must be `true`

The FastAPI OpenAPI page documents the generated request and response schemas at `/docs`.

## Initial quality baseline

The API measures image width and height, mean brightness, contrast, and an edge-detail estimate.

Initial thresholds:

- Below 320 × 320 pixels: unusable
- Mean brightness below 20 or above 245: unusable
- Mean brightness below 35 or above 220: degraded
- Contrast below 10: unusable
- Contrast below 25: degraded
- Edge-detail estimate below 4: degraded

These are heuristics for the scaffold, not validated camera-quality limits.

The browser also runs the existing MediaPipe model locally on the selected image. It displays whether a person was detected and the fraction of landmarks with visibility at least 0.6. This fraction is not a posture score or a validated full-body coverage measure.

The API currently returns `personVisibility: NOT_EVALUATED`, `visibleLandmarkRatio: null`, and analysis state `NO_DATA`. Server-side pose inference and posture measurements are not connected.

Uploaded bytes are processed in memory and are not persisted by this endpoint. The image is sent only after the user confirms consent and submits it.

## Client request lifecycle

The UI sends at most the current selected image, view and processing consent in each submission. Choosing another file resets consent. Changing the selected file/view, withdrawing consent or leaving the page aborts the pending client request and invalidates its response. The client also ignores superseded responses after response-body parsing, including if transport abort arrives late.

Requests time out after 30 seconds. The UI clears its loading state, reports the timeout and allows another submission; an older response cannot replace that retry. API errors, invalid JSON and responses that do not match the current draft result shape/view are displayed as errors rather than rendered as assessments. A synthetic example is in `fixtures/media-assessment-result.json`.

Abort and timeout are client behavior; the server may already have processed the uploaded bytes. This scaffold has no server job-cancellation or assessment deduplication endpoint. Retrying may perform the image-quality check again.
