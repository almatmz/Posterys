# Component D — Architecture Diagrams and Code Correspondence

- **Author:** Diana Sabulla (SE-2401)
- **Date:** 24 December 2026
- **Repository:** <https://github.com/almatmz/Posterys>
- **Notations Used:** C4 Model (Levels 1 and 2) and UML 2.5 (Sequence Diagram and Class / Data Contract Diagram)

---

## 1. Architecture Views Index (PA2 §4.4)

Each diagram includes an explicit title, notation name, legend, and labeled relationships. All component names match the source code directory and file layout 1-to-1.

| View | Notation | Source & Rendered PNG | Purpose & Requirements Addressed |
| :--- | :--- | :--- | :--- |
| **1. System Context** | C4 Level 1 | [01-c4-context.svg](diagrams/01-c4-context.svg) / [01-c4-context.png](diagrams/01-c4-context.png) | Defines the privacy trust boundary between the user, Posterys, local RGB webcam, OS permissions/notifications, and local model/photo storage (`FR-1`, `FR-7`, `FR-9`, `NFR-2`). |
| **2. Container & Logical Modules** *(Report Fig. 1)* | C4 Level 2 | [02-c4-container.svg](diagrams/02-c4-container.svg) / [02-c4-container.png](diagrams/02-c4-container.png) | Shows runtime containers (`Electron Main Shell`, `Web / Electron Client`, dedicated `Pose Worker`, `Local Model & WASM Assets`, `FastAPI Backend`, `Process-Memory Session Store`) and every code-aligned feature module (`FR-1`–`FR-9`, `NFR-1`–`NFR-6`). |
| **3. Core User Workflow** *(Report Fig. 2)* | UML 2.5 Sequence | [03-uml-sequence.svg](diagrams/03-uml-sequence.svg) / [03-uml-sequence.png](diagrams/03-uml-sequence.png) | Traces the end-to-end seated monitoring lifecycle (Start -> video permission -> `POST /sessions` -> local `ImageBitmap` -> `Pose Worker` -> `Frame-Quality Gate` `UNUSABLE` vs. `USABLE` branch -> calibration / 250 ms EMA -> Stop / frozen finish) plus the optional consented photo upload flow (`FR-1`–`FR-8`, `NFR-2`, `NFR-4`). |
| **4. Core Data Contracts & State** | UML Class / Data Model | [04-uml-data-model.svg](diagrams/04-uml-data-model.svg) / [04-uml-data-model.png](diagrams/04-uml-data-model.png) | Presents the main entities (`PoseFrame`, `FrameQualityAssessment`, `CalibrationReference`, `AssessmentResult`, `Measurement`, `SessionSummary`, `MediaAssessmentResult`) and their persistence/privacy boundaries (`FR-2`–`FR-8`, `NFR-2`, `NFR-6`). |

---

## 2. Exact Component-to-Source-Code Correspondence (PA2 §4.4(d))

Every component shown in the diagrams maps directly to an implemented path in `almatmz/Posterys` and serves at least one requirement in Component H (`component-h-traceability.md`):

| Architecture Component Name (Identical in Diagrams & Tables) | Exact Repository Path | Core Responsibility | Linked Requirements |
| :--- | :--- | :--- | :--- |
| **React Pages** | `apps/client/src/pages/` (`CameraPage.tsx`, `AssessmentPage.tsx`, `ResultsPage.tsx`, `HistoryPage.tsx`, `SettingsPage.tsx`) | Monitor, Photo/Video upload, Results, latest Session summary, and Settings UI; multi-modal state badges and explicit loading/error states. | `FR-1`, `FR-4`, `FR-8`, `FR-9`, `FR-10`, `FR-11`, `NFR-5`, `NFR-6` |
| **Camera Service** | `apps/client/src/features/camera/` (`camera-service.ts`, `useCamera.ts`, `CameraPreview.tsx`, `CameraSelector.tsx`) | Exclusive `MediaStream` ownership, device enumeration, generation tokens rejecting late permissions after Stop, Pause/Resume track toggling, disconnect recovery. | `FR-1`, `NFR-4` |
| **Pose Worker** | `apps/client/src/features/pose/` (`pose.worker.ts`, `pose-runtime.ts`, `usePose.ts`, `PoseOverlay.tsx`) | Dedicated CPU Web Worker running MediaPipe Tasks Vision 1.4.0 (`Pose Lite float16`, 33 landmarks) using local SHA-256 WASM/model files; max 1 request in flight; immediate `ImageBitmap.close()`. | `FR-2`, `NFR-1`, `NFR-2`, `NFR-4` |
| **Frame-Quality Gate** | `apps/client/src/features/quality/` (`frame-quality.ts`, `lighting-sampler.ts`, `QualityPanel.tsx`) | POST-19 module (owned by Diana Sabulla): 4-category quality evaluation (person visibility, coverage, Rec. 601 grayscale lighting/contrast, camera position/angle), `UNUSABLE -> NO_DATA` gating, actionable recovery hints, non-medical disclaimer. | `FR-4`, `FR-8`, `NFR-1`, `NFR-4`, `NFR-5` |
| **Posture Assessment Engine** | `apps/client/src/features/assessment/` (`geometry.ts`, `calibration.ts`, `smoothing.ts`, `analyzer.ts`, `useAssessment.ts`) | Pixel-space geometry (`width x height`), 3 s / 15-frame median reference calibration, 250 ms time-based EMA filter, unsmoothed `B0` baseline (`analyzePosture`), and Low/Normal/High sensitivity scaling. | `FR-3`, `FR-5`, `FR-9`, `NFR-1` |
| **Session Controller** | `apps/client/src/features/session/` (`live-session.ts`, `session-api.ts`, `useSensitivitySync.ts`, `SessionProvider.tsx`) | Unique `clientRequestId` per start, pause-time exclusion, `1,000 ms` frame freshness expiry, frozen finish retries, and serialized sensitivity synchronization. | `FR-5`, `FR-6`, `NFR-2`, `NFR-4` |
| **Image Request Controller** | `apps/client/src/features/media/` (`image-assessment-request.ts`, `ImagePreview.tsx`, `MediaAssessmentProvider.tsx`) | Local photo preview without upload, explicit consent gating, multipart submission, `AbortController` stale-request cancellation, and `30 s` timeout recovery. | `FR-7`, `FR-12` |
| **Electron Main Shell** | `apps/client/electron/main.cjs` | Secure `posterys://app` desktop wrapper enforcing `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, video-only permissions (microphone denied), and planned active-desktop reminder bridge. | `FR-1`, `FR-9`, `NFR-2`, `NFR-3` |
| **FastAPI Sessions Module** | `apps/api/app/sessions/` (`router.py`, `service.py`, `schemas.py`) | Local loopback (`127.0.0.1:8000`) routes `POST /sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/finish`, `GET/PUT /sessions/{id}/settings`; idempotent process-memory store (`409` on conflict) and explicit CORS. | `FR-5`, `FR-6`, `FR-10`, `FR-11`, `NFR-3`, `NFR-6` |
| **FastAPI Media Module** | `apps/api/app/media/` (`routes.py`, `validation.py`, `quality.py`, `contracts.py`) | `POST /api/v1/assessments/images`: enforces `<= 10 MiB`, `<= 25 MP`, MIME/magic-byte validation, Pillow Rec. 601 brightness/contrast quality heuristics, structured errors, and planned 2D front-view posture indicators. | `FR-7`, `FR-8`, `FR-12`, `NFR-3`, `NFR-6` |

---

## 3. Consistency Rules

1. **No contradictions across diagrams or PoC:** The C4 Container diagram, UML Sequence diagram, UML Data Model, and running PoC (`apps/client` + `apps/api`) all reflect the exact same loopback FastAPI modular monolith (`127.0.0.1:8000`), in-memory `SessionSummary` store (no active PostgreSQL in MVP), and local-only `Pose Worker`.
2. **No orphan components:** Every one of the 10 components above appears in Component H (`component-h-traceability.md`) mapped to at least one functional or non-functional requirement and test ID.


---

## 4. Rendered Architecture Diagrams

### System Context (C4 Level 1)
![Posterys System Context Diagram](diagrams/01-c4-context.png)

### Container and Code-Aligned Architecture (C4 Level 2)
![Posterys Container Architecture Diagram](diagrams/02-c4-container.png)

### Core User Workflow (UML 2.5 Sequence)
![Posterys Core Sequence Diagram](diagrams/03-uml-sequence.png)

### Core Data Contracts and Ephemeral State (UML Class Model)
![Posterys Data Model Diagram](diagrams/04-uml-data-model.png)
