# Posterys — Architecture Description

**Version:** 0.5

**Updated:** 26 December 2026

**Status:** Current implementation, with planned extensions explicitly separated.

## Architecture at a glance

Posterys uses a client-server architecture: a shared Web/Desktop client with local computer vision and a single FastAPI backend organized into feature modules. The backend is a small modular monolith: `sessions` and `media` are registered in the same application and deployed together. A client Web Worker is a local processing context, not a server microservice.

```mermaid
flowchart LR
  subgraph Device[Client device - browser or Electron renderer]
    Camera[Camera service] --> Worker[Local MediaPipe worker]
    Worker --> Client[React client - calibration and feedback]
  end
  Client -->|HTTP - aggregate session requests or consented selected image| API[One FastAPI application - sessions and media]
  API --> Memory[Process-memory session records]
```

The image-quality checks run inside the FastAPI media module. The diagram shows application/process boundaries, not every internal call. No live camera frames or per-frame landmarks are uploaded.

One backend deployment fits the current responsibilities: session and image-request modules share API configuration and error handling; live inference already runs on the device. There is no current requirement for independently deployed session/media servers. Keep their responsibilities and contracts separate inside the application; consider a separate processing worker if measured image/video workload later requires independent capacity. This rationale follows the processing requirements, not the academic submission format or development deadline.

## 1. Scope and implementation status

The current application provides camera selection and lifecycle controls, local MediaPipe inference, frame-quality gating/recovery hints, explicit front-view reference calibration, smoothed reference-relative feedback, sensitivity synchronization, and JPEG/PNG upload with image-quality results. Web and Electron use the same React code. Windows is the native target checked by earlier automated Desktop smoke tests; physical-camera/platform acceptance and native macOS validation remain separate work. The [MTR snapshot](mtr/README.md#automated-verification) records current client/API/browser checks.

The API stores sessions and retry keys in process memory. It has no database, authentication, saved history or connected server posture model. Image responses intentionally return `NO_DATA`, unavailable posture measurements and `NOT_EVALUATED` server person visibility. The Settings/Sessions layouts expose planned controls as unavailable rather than simulating completed features.

The [legacy Python prototype](../legacy/python-prototype/README.md) is a separate reference implementation with its own dependencies. It is not embedded into the React/Electron runtime. Broader image metrics, media jobs, durable history, reminders, desktop release/privacy work and reports remain in the [team plan](project-plan.md#8-ten-week-project-plan); their presence in the plan does not imply implementation.

## 2. Architecture views

Use the [implementation view index](../diagrams/pa2/README.md) for context, components, deployment, camera state, live/image sequences and data contracts. It links each PlantUML source to its PNG export and code responsibilities. The `pa2` directory identifies where those views originated; the files also document the application.

The original October diagrams are retained as earlier product proposals:

- [System Context](../diagrams/system_context_diagram.puml).
- [Use Cases](../diagrams/use_case_diagram.puml).
- [Draft Component Diagram](../diagrams/component_diagram.puml).

Their PostgreSQL, account, tray and full-body server components are proposed scope. In particular, any earlier server-live interpretation is superseded by the local-live boundary in [ADR 0002](adr/0002-local-live-consented-media.md). Component arrows show dependencies; sequence views show scenarios.

## 3. Component responsibilities

| Implemented area       | Location                                                 | Responsibility                                                                                            |
| ---------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Shared UI              | `apps/client/src/pages/`, `App.tsx`                      | Monitor, upload, results, latest-session and settings layouts; explicit loading/error/unavailable states. |
| Camera access          | `apps/client/src/features/camera/`                       | Permission, device selection, capture ownership, Pause/Resume/Stop and interrupted/ended streams.         |
| Local CV               | `apps/client/src/features/pose/`, `features/assessment/` | Local worker inference, geometry, stable reference, freshness and reference-relative feedback.            |
| Client API controllers | `apps/client/src/features/session/`, `features/media/`   | Session requests/counters/retries and consented-image request identity, cancellation and timeout.         |
| Desktop shell          | `apps/client/electron/main.cjs`                          | Shared renderer, application lifecycle, secure local scheme and video-only permission handling.           |
| FastAPI sessions       | `apps/api/app/sessions/`                                 | Create/read/finish and sensitivity settings routes, idempotency/conflicts and process-memory records.     |
| FastAPI media          | `apps/api/app/media/`                                    | Consented JPEG/PNG validation and image-quality heuristics; no connected pose measurements.               |
| Integration formats    | `contracts/`, `fixtures/`                                | Draft schemas/types, OpenAPI snapshot and test/integration examples.                                      |

`apps/api/app/main.py` assembles the backend modules and common CORS/error handling. UI code and local CV do not require the legacy Python runtime. The camera and OS permissions are external dependencies, not repository services.

## 4. Main data flows

### 4.1 Seated foreground monitoring

1. Start requests the selected camera. Denial produces a recoverable message and no session.
2. Successful capture starts a local session/controller and an asynchronous API create request. Local inference remains usable when the API is offline.
3. Unmirrored frames enter the MediaPipe worker; it returns original dimensions and landmarks. Preview and overlay are mirrored together for display.
4. Explicit calibration collects stable face/shoulder observations for a median reference. Fresh frames are compared with that user-selected reference.
5. The UI shows `GOOD POSTURE` with "Within the reference range", deviation, calibration or unavailable input. The status does not establish that the chosen reference is healthy.
6. Pause disables video tracks and inference while retaining allocation, session and reference. Resume continues them. Stop, navigation, sample switching or an ended capture releases the stream, clears the reference and freezes a finish summary for the original session.

Camera results expire after 1,000 ms. Temporary mute clears usable feedback while retaining the session/reference. Five seconds without video-time progress after model initialization stops the worker with a recoverable error; Stop remains available. Selecting a different device requires Stop and a new calibration. Aggregate counters distinguish assessed, unknown and paused time; no raw live frames/landmarks are sent to the API.

### 4.2 Desktop background monitoring

**Planned.** The current foreground monitor runs while its screen is mounted; leaving it releases capture. Background sampling, active-desktop notifications, tray/hidden-window operation and their settings require their planned implementations and platform tests. The existing Electron shell alone does not supply those features.

A future reminder controller must use valid sustained deviations, duration/cooldown settings and explicit user controls. Unknown input, Pause, mute and Stop must suppress reminders. Capture ownership must be coordinated with foreground monitoring. These are design constraints, not completed behaviour.

### 4.3 Full-body assessment

The implemented media slice is a JPEG/PNG quality flow:

1. File selection displays the image and local landmark preview without uploading it.
2. Analyze image requires explicit processing consent and sends a multipart file/view request.
3. FastAPI enforces byte/type/signature/decoding/pixel limits and computes quality metrics.
4. Results displays the quality response and explicit unavailable posture values. Completed results remain in client memory during navigation; file/view/consent changes invalidate them and pending navigation cancels the request.

Connected server person visibility, body measurements, MP4/jobs and full-body live remain planned. Future full-body live inference follows the same local-processing boundary. File cancellation cannot undo server work already received or completed.

### 4.4 History, statistics and reports

**Planned durable workflow.** The current Sessions view shows only the latest client-session summary; API records live in memory. It is not a saved-history service.

Persistent history, user identity/ownership, consented storage, deletion, statistics and PDF need explicit data models, APIs and tests. PostgreSQL is an earlier proposal, not a running dependency. Persistence work must define recovery and compatibility for the existing session counters and retry semantics.

## 5. Data handling and failure behaviour

| Data / condition          | Implemented handling or current limit                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live frames and landmarks | Client processing memory; no live-frame upload or recording. Prepared model/WASM assets load locally.                                               |
| Consented selected image  | API upload validation and quality check. Upload handles close after success/errors; framework temporary spooling may occur before route processing. |
| Client media result       | In-memory file/result and managed preview URL; pending changes cancel/invalidate old requests. No durable result store.                             |
| Session records           | One API process-memory store; restart loses sessions and idempotency keys. Client pending summaries survive navigation, not reload/exit.            |
| Missing/stale tracking    | Clear valid feedback and count unknown time; unavailable measurements are null rather than false zeroes.                                            |
| Camera/runtime failure    | Clear feedback, show recovery/Stop controls and release ended captures. Runtime failure can leave capture allocated until Stop.                     |
| API failure               | Visible session/upload error and explicit retry; local camera processing remains usable.                                                            |

The server currently has no authentication or durable multi-user store. Loopback development CORS is explicit. Public hosting, ownership/access control, storage/cleanup and native-platform guarantees require separate implementation and verification; they are not established by the diagrams.

## 6. Requirement traceability

| Requirements | Architecture area and status                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| FR-01–FR-04  | Shared UI, camera and local CV: implemented reference/capture slice, with physical and accuracy evaluation pending.     |
| FR-05, FR-06 | Desktop/background/reminder requirements: Electron shell exists; background/reminder controllers remain planned.        |
| FR-07–FR-09  | Local live boundary and consented-media API: JPEG/PNG quality slice implemented; full-body metrics/jobs remain planned. |
| FR-10–FR-13  | Durable history/statistics/reporting and related application services: planned.                                         |
| FR-14, FR-15 | Explicit transmission consent is implemented; persistent storage/ownership/deletion controls remain planned.            |

Use the [requirements and acceptance cases](requirements.md#8-acceptance-test-traceability) for detailed coverage and the [evaluation plan](evaluation-plan.md) for recorded results and remaining physical/performance work. A component's existence does not prove that every associated requirement is complete.

## 7. Open architectural decisions

- Connect reviewed server image-pose/measurement processing without changing the no-live-upload boundary. POST-19 frame-quality rules are integrated; their experimental thresholds still require evaluation.
- Evaluate detector coverage, geometry thresholds and model/device performance using the agreed test conditions.
- Define durable storage, ownership/deletion and recovery before adding history; preserve or explicitly version existing contracts.
- Define video/job resource limits and cleanup before media-processing extensions.
- Implement notification/background settings and capture ownership, then validate native permissions, packaging and target platforms. Current session sensitivity settings are already implemented.

The module split permits these increments without requiring a service per feature. Deployment changes should follow measured workload or an independent deployment need. Update affected requirements, contracts, diagrams and acceptance evidence together.

## 8. Current course implementation and design rationale

The implementation uses the shared `apps/client/` and `apps/api/` layout. The earlier standalone prototype is isolated in `legacy/python-prototype/`. The [charter](pa1/charter.md) and [team plan](project-plan.md#8-ten-week-project-plan) describe delivery priorities; they do not make planned components part of the running application. Proposed seconds-based `/api/v1` session fields do not replace the implemented millisecond `/sessions` contract. Calibration uses a median reference. POST-17 adds a 250 ms time-based EMA and Low/Normal/High sensitivity; the unsmoothed analyzer remains the B0 comparison baseline. Missing input resets filter history. POST-19 unusable quality blocks calibration/assessment and clears previous valid feedback. These engineering thresholds are experimental, not validated accuracy results.

Users need consent, clear quality states and Stop; Almat's client/runtime concerns are lifecycle and permissions; Zhanel's geometry/session concerns are units and reference consistency; Diana's media/quality concerns are rejection and availability. The assessor needs traceable, reproducible evidence. The views below address these concerns.

### Components and data contracts

| Component / implementation                            | Input and responsibility                                                                                            | Output / boundary                                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| React pages: `apps/client/src/pages/`                 | User commands, permission/error/quality states and result presentation                                              | Calls feature controllers; does not embed server inference                                                |
| Camera service: `features/camera/`                    | Exclusive ownership of the selected MediaStream; generation tokens reject late permission results                   | Camera events, monotonic timestamps and frames; Stop releases tracks                                      |
| Pose worker: `features/pose/`                         | Transferred ImageBitmap, source/view and increasing timestamp; local Tasks Vision/model/WASM; one request in flight | 33-point PoseFrame or no_pose; closes bitmap; no network frame upload                                     |
| Geometry/calibration/analyser: `features/assessment/` | Front-view landmarks, original dimensions, valid quality, reference and sensitivity                                 | Pixel-space geometry, median reference, EMA feedback and WITHIN_REFERENCE/DEVIATION/NO_DATA               |
| Local quality: `features/quality/`                    | Pose frame, source/view and locally sampled lighting metrics                                                        | Usable/degraded/unusable quality, structured reasons and recovery hints; unusable input blocks assessment |
| Session controller: `features/session/`               | Camera events, fresh analysis states and sensitivity; keys, pause accounting and frozen retries                     | Aggregate create/finish and serialized sensitivity requests; old responses cannot replace current state   |
| Image request controller: `features/media/`           | File, view and explicit processing consent                                                                          | Multipart selected-file request; cancellation, identity checks and 30-second timeout                      |
| FastAPI sessions: `apps/api/app/sessions/`            | Validated create/read/finish and sensitivity GET/PUT                                                                | Process-memory records/settings; idempotency/conflicts, no authentication or durable store                |
| FastAPI media: `apps/api/app/media/`                  | Consented JPEG/PNG; byte, signature, decoding and pixel validation                                                  | Image quality and structured reasons; server pose/measurement module is still planned                     |
| Electron main: `apps/client/electron/main.cjs`        | App lifecycle, custom secure scheme and video-only permission                                                       | Sandboxed/context-isolated renderer; notification-only bridge is planned, no current preload              |

`features/` paths in the table are relative to `apps/client/src/`. `contracts/types.ts`, `contracts/posterys.schema.json` and `fixtures/` define the draft wire formats. Python/Pydantic models are maintained in the API modules; contract/fixture checks help keep the representations aligned. `poseFrame.imageSize` is the unmirrored source size. Normalised x/y are multiplied by width/height before angles/ratios; z and model-estimated world coordinates do not establish calibrated clinical distances. Missing values are null with `available: false`. Capture timestamps use performance.now(); session start/end timestamps are UTC.

Implemented routes are `GET /health`, `POST /sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/finish`, `GET /sessions/{id}/settings`, `PUT /sessions/{id}/settings`, and `POST /api/v1/assessments/images`. Session settings currently contain sensitivity only; they are not background-reminder settings. API CORS permits GET, POST and PUT for explicit local origins. Errors use top-level `code`, `message`, `details`. Current session durations are milliseconds, not the technical concept's future seconds fields. OpenAPI is served at `/openapi.json`; interactive docs are `/docs` while the API runs.

### Views and implementation links

Each detailed view is an editable PlantUML source with a matching PNG export. These describe logical components and scenario boundaries; each component box is not a separately deployed service. The [diagram index](../diagrams/pa2/README.md) explains the elements and export guidance.

| View                                                          | Purpose / model kind                                                | Requirement and implementation link                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| [Context](../diagrams/pa2/context.puml)                       | System boundary, user, camera and OS dependencies                   | FR-01/14; camera service and Electron main                |
| [Use cases](../diagrams/pa2/use-cases.puml)                   | Core user goals; planned reminders separated                        | FR-01/02/04/06/08/09/16; CameraPage and AssessmentPage    |
| [Components](../diagrams/pa2/components.puml)                 | Responsibilities and local/API processing split                     | FR-03/09/14/16/17; feature folders and API modules        |
| [Deployment](../diagrams/pa2/deployment.puml)                 | Windows client/worker, OS and loopback API                          | NFR-01/04/05/07; runtime/assets and launch commands       |
| [Live sequence](../diagrams/pa2/live-session-sequence.puml)   | Permission, local inference, Pause/Resume and aggregate finish      | FR-01/02/16; camera/session controllers; session E2E      |
| [Image sequence](../diagrams/pa2/image-request-sequence.puml) | Consent, bounded validation, result and stale-response cancellation | FR-08/09/14/17; image request controller and media routes |
| [Camera state](../diagrams/pa2/camera-state.puml)             | Exact capture states and analysis-state separation                  | FR-01/04; CameraStatus in shared contracts                |
| [Domain](../diagrams/pa2/domain.puml)                         | Session, pose, measurements and quality fields                      | NFR-08; TS/Pydantic models and JSON fixtures              |

The domain view is a data-contract model, not an ER schema. No database is required for process-memory sessions. The diagrams omit accounts, cloud history, video workers and hidden/tray agents because those belong to the deferred product scope.

### Local and API processing boundary

| Input                           | Where processing happens                                       | Current output / transmission                                                                                                                                                             |
| ------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live camera                     | Local pose worker and client assessment module                 | Landmarks, calibration and comparison stay on-device; no live frames or per-frame landmarks go to the session API.                                                                        |
| Supplied sample image           | Local client worker with prepared MediaPipe/WASM assets        | Landmark demonstration only; the sample does not establish a live reference or a correct posture.                                                                                         |
| Selected-image preview          | Local client worker                                            | Person-visibility preview only; choosing a file does not submit it.                                                                                                                       |
| Consented JPEG/PNG after Submit | FastAPI service; loopback `127.0.0.1:8000` in the course setup | Receives the selected file, validates it and calculates image quality. Posture is NO_DATA and server person visibility is NOT_EVALUATED until the planned image-pose module is connected. |
| Session create/finish           | Local FastAPI service                                          | Create receives mode, pipeline identity and request key; finish receives aggregate counters. Records and retry keys are process-memory only.                                              |

The [supervisor feedback and response](pa2/README.md#supervisor-feedback-and-response) support the local-live approach and request this image clarification. Public hosting and pilot collection are separate later decisions. The [original UX mockups](ux/README.md) now guide the layouts of Monitor, Photo / video, Results, Sessions and Settings. The client exposes only implemented behaviour; broader-product controls remain disabled. See the [POST-18 integration and checks](web-desktop-scaffold.md#post-18-camera-integration-and-interface).

### Decisions and limitations

[ADR 0002](adr/0002-local-live-consented-media.md) compares server, client and mixed processing. [ADR 0003](adr/0003-session-lifecycle-memory.md) compares memory, SQLite and PostgreSQL and explains retry/reference semantics. [ADR 0001](adr/0001-web-desktop-scaffold.md) retains the original scaffold decision.

Only aggregate session counters and explicitly submitted images cross the API boundary. Uploaded bodies may be spooled to an OS temporary file by the framework before route validation; handles are closed, but client abort is not a server rollback. Current deployment is loopback. Session records/keys vanish on API restart; pending summaries survive client navigation but not reload/exit. API outages leave local inference usable.

Correspondence rule: implemented diagram boxes map to the code paths above; planned boxes map to the [project work packages](project-plan.md#8-ten-week-project-plan). Scenarios map to [acceptance cases](requirements.md#8-acceptance-test-traceability). Update diagram source and PNG together; original October sources/exports are preserved.
