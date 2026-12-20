# Posterys — Architecture Description

> **Product architecture and course implementation.** The original structure and diagrams are retained. The December technical concept updates the processing boundary: all live inference is local; only selected media goes to the API. Section 8 maps the bounded course MVP to code and current views.

**Version:** 0.3
**Date:** 20 December 2026 (updated from the 19 October baseline)
**Status:** Product architecture with the current implementation mapped in section 8

## 1. Scope and implementation status

The proposed system combines shared web/desktop interfaces, local live posture processing and server processing of explicitly submitted media.

Desktop targets are Windows and macOS.

The earlier standalone Python/OpenCV/MediaPipe prototype remains available. The current shared React/Electron client provides camera controls, local MediaPipe inference, reference-relative seated feedback and session/image API integration.

FastAPI currently provides process-memory sessions and JPEG/PNG quality responses. Connected server pose measurements and active-desktop reminders remain pending; database storage, hidden/tray monitoring and PDF are outside the course MVP.

React, Electron, FastAPI and local MediaPipe Tasks Vision are implemented choices. PostgreSQL and the broader services below remain product proposals; Windows is the native course acceptance target and macOS validation is deferred. The active POST-21/22/23/24/25 plan includes jobs/video sampling, persistent history and agreed desktop/privacy work. These are planned extensions, not implemented components; the minimum course diagrams do not cancel their tracker scope.

## 2. Architecture views

The three original October views remain design history; their server-live arrows are superseded by the local-live boundary. Current course views are mapped in section 8.

- [System Context](../diagrams/system_context_diagram.puml): users, external camera/OS and the overall system boundary.
- [Use Cases](../diagrams/use_case_diagram.puml): planned user scenarios and desktop-only background operation.
- [Component Diagram](../diagrams/component_diagram.puml): client, backend and storage responsibilities.

Component arrows represent calls/dependencies. Returned results are omitted. The arrows do not show a chronological sequence of every camera frame.

## 3. Component responsibilities

| Component               | Responsibility                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared User Interface   | React screens for camera controls, feedback, media selection and results; history and broader settings remain planned.                                                                  |
| Camera and Media Access | Permissions, camera lifecycle and selected files. Coordinates capture ownership between foreground and background modes.                                                                |
| Local Posture Engine    | Local live landmark inference, quality checks, reference capture and reference-relative measurements/feedback. The TypeScript client is separate from the earlier Python demonstration. |
| Desktop Agent           | Proposed Electron tray/menu-bar operation, periodic local checks and native reminders. Desktop only.                                                                                    |
| HTTP API                | FastAPI boundary for explicit media requests and session summaries; accounts, synchronisation, saved results and reports remain planned. Validates requests and enforces limits.        |
| Full-body CV Pipeline   | Selected-model inference, landmark quality checks and view-appropriate measurements. Returns results, unavailable metrics and explanations.                                             |
| Application Services    | Accounts, consent settings, saved sessions, statistics, preventive information, PDF generation and deletion.                                                                            |
| PostgreSQL              | Proposed persistent storage for accounts, settings and consented structured measurements.                                                                                               |

The camera and operating system are external dependencies.

Camera permission and native-notification availability depend on the platform and user settings.

## 4. Main data flows

### 4.1 Seated foreground monitoring

1. The user starts monitoring and grants camera access.
2. Camera and Media Access supplies frames to the Local Posture Engine.
3. The engine checks required landmarks and establishes a stable reference.
4. Supported head/shoulder measurements are compared with the reference.
5. The interface displays setup, within-reference, deviation or insufficient-data feedback.
6. Stopping ends processing and releases camera access.

Camera frames remain local.

Optional consented measurement synchronisation uses the API.

Local desktop monitoring does not require a remote account or an available server after installation with required assets.

The reference is user-selected. Frontal 2D observations do not directly measure muscle strain or establish spinal diagnoses.

### 4.2 Desktop background monitoring

The user explicitly enables background mode.

The Desktop Agent requests checks from the same Local Posture Engine at interval N while the main window is hidden.

Valid sustained deviations may produce native reminders according to configured duration and repeat limits.

Invalid tracking does not trigger posture reminders.

This hidden/tray workflow is deferred. In the current foreground client, Pause disables tracks/inference but retains allocation, session and reference; Stop releases tracks and resets reference. Capture ownership must be coordinated before background modes are added.

The web version provides foreground monitoring. Browser background monitoring is outside this proposal.

### 4.3 Full-body assessment

1. For live assessment, the client explains the view/framing and runs inference locally; Stop ends local capture/inference. Full-body live is deferred in the course.
2. For selected media, the interface explains server processing and obtains explicit consent plus Submit.
3. The API validates the file and invokes the media CV pipeline; the current JPEG/PNG endpoint returns quality only.
4. The planned connected pipeline returns supported measurements, landmarks, quality warnings and explanations.
5. With future storage consent, structured results may be passed to Application Services; persistent storage and video remain deferred.

Media limits must be enforced server-side.

Unsupported or inadequately visible measurements remain unavailable.

Raw media are temporary processing inputs under a documented cleanup policy. Indefinite raw-media storage is outside this design.

### 4.4 History, statistics and reports

An authenticated user requests their own saved sessions through the API.

Application Services verifies ownership and reads PostgreSQL.

Statistics separate assessed time from unknown time.

PDF output uses the same values and definitions as the interface.

Deletion follows the same ownership checks.

Revoking future storage consent prevents subsequent session saves. Existing records remain available for explicit deletion.

## 5. Data handling and failure behaviour

| Data / condition         | Intended handling                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| All live camera frames   | Local processing memory; no automatic server upload or raw-media recording.                                                    |
| Selected uploaded media  | Explicit server request; close handles after processing/errors. Client cancellation does not retract already received bytes.   |
| Measurements and history | Persistent storage/synchronisation under corresponding user controls. Include timestamps, view, quality and pipeline version.  |
| Accounts and settings    | Protected remote records; credentials/secrets excluded from public source and application logs.                                |
| Invalid tracking         | NO DATA/unavailable measurements; no stale valid assessment or posture reminder.                                               |
| Camera unavailable       | Explain the state and preserve usable exit/stop controls.                                                                      |
| Server unavailable       | Show a selected-media/session error; local live monitoring remains independent. Future remote history has the same separation. |

Access control, HTTPS deployment, cleanup and privacy behaviour require implementation and testing.

The diagram does not establish that these requirements have passed validation.

## 6. Requirement traceability

| Requirements | Responsible architecture area                                         |
| ------------ | --------------------------------------------------------------------- |
| FR-01–FR-04  | Shared UI, Camera and Media Access, Local Posture Engine.             |
| FR-05, FR-06 | Desktop Agent, Local Posture Engine, OS integration.                  |
| FR-07–FR-09  | Shared UI and local CV for live; HTTP API/media CV for uploads.       |
| FR-10–FR-13  | HTTP API, Application Services, PostgreSQL.                           |
| FR-14, FR-15 | Capture/consent controls, HTTP API, Application Services, PostgreSQL. |

Detailed acceptance criteria:

- [Requirements](requirements.md)

Platform, reliability, performance, privacy and reporting checks:

- [Evaluation plan](evaluation-plan.md)

## 7. Open architectural decisions

- Remaining server image-pose integration and deferred full-body model coverage; the local Tasks Vision/Pose Lite runtime is selected.
- Supported landmarks, assessment views and measurement definitions.
- Review of draft API contracts and future durable-storage schema; current sessions are process-memory only.
- Media limits and temporary-file cleanup policy.
- Desktop packaging and native permissions/notifications on Windows and macOS.
- Background scheduling, inference/UI isolation and measured hardware requirements.

Resolve these through technology comparison and integration experiments.

Update related requirements, diagrams and evaluation cases together.

## 8. Current course implementation and design rationale

The [confirmed charter](pa1/charter.md) bounds its ten-week subset. The proposed separate web/desktop/packages layout is adapted to the existing shared `apps/client/` and `apps/api/`; no directory migration is needed. Proposed seconds-based `/api/v1` session fields do not replace the implemented millisecond `/sessions` contract. Calibration uses a median reference; the current TypeScript analyser is unsmoothed. EMA is a future comparison candidate.

Users need consent, clear quality states and Stop; Almat's client/runtime concerns are lifecycle and permissions; Zhanel's geometry/session concerns are units and reference consistency; Diana's media/quality concerns are rejection and availability. The assessor needs traceable, reproducible evidence. The views below address these concerns.

### Components and data contracts

| Component / implementation                            | Input and responsibility                                                                                            | Output / boundary                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| React pages: `apps/client/src/pages/`                 | User commands, permission/error/quality states and result presentation                                              | Calls feature controllers; does not embed server inference                                        |
| Camera service: `features/camera/`                    | Exclusive ownership of the selected MediaStream; generation tokens reject late permission results                   | Camera events, monotonic timestamps and frames; Stop releases tracks                              |
| Pose worker: `features/pose/`                         | Transferred ImageBitmap, source/view and increasing timestamp; local Tasks Vision/model/WASM; one request in flight | 33-point PoseFrame or no_pose; closes bitmap; no network frame upload                             |
| Geometry/calibration/analyser: `features/assessment/` | Front-view landmarks, original width/height, visibility and user reference                                          | Pixel-space measurements, availability/reasons and WITHIN_REFERENCE/DEVIATION/NO_DATA             |
| Session controller: `features/session/`               | Camera events and fresh analysis states; keys, pause accounting and frozen retries                                  | Aggregate create/finish requests only; old requests cannot replace a newer session                |
| Image request controller: `features/media/`           | File, view and explicit processing consent                                                                          | Multipart selected-file request; cancellation, identity checks and 30-second timeout              |
| FastAPI sessions: `apps/api/app/sessions/`            | Create/read/finish requests validated by Pydantic                                                                   | Process-memory SessionSummary; idempotency/conflict behaviour, no authentication or durable store |
| FastAPI media: `apps/api/app/media/`                  | Consented JPEG/PNG; byte, signature, decoding and pixel validation                                                  | Image quality and structured reasons; server pose/measurement module is still planned             |
| Electron main: `apps/client/electron/main.cjs`        | App lifecycle, custom secure scheme and video-only permission                                                       | Sandboxed/context-isolated renderer; notification-only bridge is planned, no current preload      |
| Active-desktop reminders, planned                     | Fresh sustained deviation plus settings and lifecycle                                                               | OS notification after T with cooldown C; mute/pause/Stop/unknown suppress it                      |

`contracts/types.ts`, `contracts/posterys.schema.json` and `fixtures/` define the draft wire formats. `poseFrame.imageSize` is the unmirrored source size. Normalised x/y are multiplied by width/height before angles/ratios; z and model-estimated world coordinates do not establish calibrated clinical distances. Missing values are null with `available: false`. Capture timestamps use performance.now(); session start/end timestamps are UTC.

Implemented routes are `GET /health`, `POST /sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/finish`, and `POST /api/v1/assessments/images`. Errors use top-level `code`, `message`, `details`. Current session durations are milliseconds, not the technical concept's future seconds fields. OpenAPI is served at `/openapi.json`; interactive docs are `/docs` while the API runs.

### Views and implementation links

Each view is an editable PlantUML source with PNG exports. The [diagram index](../diagrams/pa2/README.md) explains the elements and export guidance.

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

| Input | Where processing happens | Current output / transmission |
| --- | --- | --- |
| Live camera or supplied sample | Local client worker with prepared MediaPipe/WASM assets | Landmarks and reference-relative analysis stay on-device; no live frames or per-frame landmarks go to the session API. |
| Selected-image preview | Local client worker | Person-visibility preview only; choosing a file does not submit it. |
| Consented JPEG/PNG after Submit | FastAPI service; loopback `127.0.0.1:8000` in the course setup | Receives the selected file, validates it and calculates image quality. Posture is NO_DATA and server person visibility is NOT_EVALUATED until the planned image-pose module is connected. |
| Session create/finish | Local FastAPI service | Receives settings and aggregate counters; records are process-memory only. |

The [supervisor feedback and response](pa2/README.md#supervisor-feedback-and-response) support the local-live approach and request this image clarification. Public hosting and pilot collection are separate later decisions. The [original UX mockups](ux/README.md) guide the later visual alignment; the current PoC does not claim to match them yet.

### Decisions and limitations

[ADR 0002](adr/0002-local-live-consented-media.md) compares server, client and mixed processing. [ADR 0003](adr/0003-session-lifecycle-memory.md) compares memory, SQLite and PostgreSQL and explains retry/reference semantics. [ADR 0001](adr/0001-web-desktop-scaffold.md) retains the original scaffold decision.

Only aggregate session counters and explicitly submitted images cross the API boundary. Uploaded bodies may be spooled to an OS temporary file by the framework before route validation; handles are closed, but client abort is not a server rollback. Current deployment is loopback. Session records/keys vanish on API restart; pending summaries survive client navigation but not reload/exit. API outages leave local inference usable.

Correspondence rule: implemented diagram boxes map to the code paths above; planned boxes map to the [project work packages](project-plan.md#8-ten-week-project-plan). Scenarios map to [acceptance cases](requirements.md#8-acceptance-test-traceability). Update diagram source and PNG together; original October sources/exports are preserved.
