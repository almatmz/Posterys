# ADR 0002 Local live inference and consented media processing

## Context and forces

The December technical concept places every live camera workflow on the device. The confirmed MVP needs local seated monitoring, usable camera controls when the API is unavailable and explicit image submission. FR-03/08/09/14 and NFR-02/03/04 constrain latency, privacy, failure handling and reproducibility. Browser pose inference has been demonstrated, but target performance and server image measurements remain unmeasured/unimplemented.

## Alternatives

| Option                                | Benefits                                                                              | Costs and requirement fit                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| All inference on the server           | One detector/runtime and central compute                                              | Continuous live transmission conflicts with FR-14; network/API becomes a live dependency; adds deployment/retention work.                                                |
| All inference on the client           | No media upload; detector can work offline after setup                                | A valid alternative, but server image-quality/assessment work and the supplied media boundary would need redesign; device/runtime variability applies to every workflow. |
| Local live plus explicit server media | Keeps live frames local, reuses current worker and media API, separates failure paths | Two runtime implementations require versioned definitions/shared fixtures; upload consent, validation and server cleanup remain necessary.                               |

## Decision

Use local MediaPipe Tasks Vision for live frames and local preview. A worker receives transferred bitmaps, closes them and returns the shared pose contract; the UI admits at most one request in flight. Local model/WASM assets are pinned at setup. Do not send frames or per-frame landmarks to session endpoints.

Use FastAPI for explicitly submitted JPEG/PNG only. Consent plus Submit gates transmission; extension/MIME/signature/decode/size/pixel checks protect the processing boundary. The current endpoint computes image quality, not connected pose measurements. FR-09 remains pending until quality/measurement packages and schema tests are implemented.

Future full-body live remains local. Server-side full-body live in the October product design is superseded. MP4 workers and public hosting are deferred; no resource/performance superiority is asserted.

## Consequences and verification

- Local camera/sample inference is independent of API availability; selected-image submission can fail visibly without stopping it.
- Image/request cancellation prevents stale UI updates but cannot retract already received uploads. Framework temporary spooling must be considered; application-level no-retention is not proof of no OS temporary files.
- TS/Python measurement parity needs original frame dimensions, identical landmark indices, units, unavailable semantics and pipeline versions.
- AT-04/07/08/09/11/13/15 verify geometry, input boundaries, consent, lifecycle, performance and offline behaviour. Existing tests provide a subset; native/offline and measured performance are outstanding.
- Implementation: `features/pose/`, `features/media/`, `features/assessment/`, `apps/api/app/media/`. See the component/deployment/image-sequence views and the POST-19/20/22 processing and POST-18/24 native-integration work in the project plan.

Revisit if target hardware cannot meet NFR-02, the supported detector changes, or public/cloud processing enters scope. Any exception to the no-live-upload boundary requires an explicit scope/privacy decision rather than an automatic fallback.

The [supervisor feedback](../pa2/README.md#supervisor-feedback-and-response) supports the local-processing direction and requests clarification of image processing. The architecture boundary table makes that distinction explicit. This feedback does not establish completed native/privacy acceptance or approval of a participant study.
