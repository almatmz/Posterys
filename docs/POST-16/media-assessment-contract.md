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