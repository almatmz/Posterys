# Component E — Architecture Decision Records (ADRs)

- **Author:** Diana Sabulla (SE-2401)
- **Date:** 24 December 2026
- **Minimum Individual Requirement:** 2 records, >= 2 feasible options each (**delivered: 3 records, 3 options each**).
- Every record explicitly references Component A requirement identifiers (`FR-*`, `NFR-*`), compares feasible alternatives against those requirements, and states concrete costs/limitations.

---

## ADR-001: Hybrid Local-First Live Inference with Explicit Consented Server Photo Analysis

- **Status:** Accepted & Implemented (`apps/client/src/features/pose/`, `apps/client/src/features/media/`, `apps/api/app/media/`)
- **Context & Requirements:** `FR-2`, `FR-4`, `FR-7`, `FR-8`, `NFR-1`, `NFR-2`, `NFR-3`, `NFR-4`. Students and desk workers require real-time seated monitoring (`>= 5 FPS`, `p95 < 500 ms` per `NFR-1`) without streaming continuous webcam video over a network (`NFR-2`), while also supporting bounded JPEG/PNG validation and future server-side multi-metric image assessment (`FR-7`, `FR-8`) that can survive API outages during live monitoring (`NFR-4`).

### Options Considered

| Option | Description | Alignment with Requirements | Costs & Limitations |
| :--- | :--- | :--- | :--- |
| **Option A: All-Server Inference** | Stream live webcam frames over WebSockets/HTTP to FastAPI for centralized MediaPipe/OpenCV inference. | Single Python CV codebase; central compute. | **Violates `NFR-2`** (transmits continuous biometric video), creates network latency risk for `NFR-1`, and makes API outage break live monitoring (**violates `NFR-4`**). |
| **Option B: All-Client Inference** | Run both live webcam tracking and all uploaded photo validation/assessment purely inside browser/Electron JS/WASM with no backend API. | Satisfies `NFR-2` (zero uploads) and works fully offline. | Complicates strict server-side upload security checks (`NFR-3`), blocks future server-hosted Python CV models (`FR-8`, post-MVP `FR-10`/`FR-12`), and ties all photo workloads to variable client devices. |
| **Option C (Selected): Hybrid Local Live + Consented Server Media** | Execute all live 33-landmark pose extraction (`Pose Worker`), `Frame-Quality Gate`, calibration, and EMA analysis locally on-device; send only explicitly consented JPEG/PNG photos and aggregate session counters to local FastAPI. | **Satisfies `FR-2`, `FR-4`, `FR-7`, `FR-8`, `NFR-1`, `NFR-2`, `NFR-3`, `NFR-4`** simultaneously. | Requires maintaining parity between TypeScript client (`lighting-sampler.ts`) and Python server (`validation.py`/`quality.py`) reason codes and Rec. 601 luminance formulas; client abort cannot roll back already-received upload bytes. |

### Decision & Justification
**Selected Option C (Hybrid Local Live + Consented Server Media).** Local CPU Web Worker inference with SHA-256-pinned WASM/model assets guarantees zero live frame uploads (`NFR-2`) and keeps seated monitoring fully usable if the FastAPI process is offline (`NFR-4`). Meanwhile, gating `POST /api/v1/assessments/images` behind explicit consent + Submit (`FR-7`) preserves a clean Python/FastAPI boundary for server-side file validation (`NFR-3`) and extensible 2D photo indicators (`FR-8`).

### Consequences & Limitations
- **Cost 1 (Dual-runtime parity):** Quality thresholds and Rec. 601 luminance calculations must stay synchronized across TypeScript and Python via shared JSON Schema fixtures (`contracts/posterys.schema.json`, `fixtures/`).
- **Cost 2 (Client CPU load):** Running MediaPipe Pose Lite on the user's CPU can compete with other desktop apps on low-end laptops (`R-04`), requiring 1-frame-in-flight backpressure and 60 s benchmarking (`NFR-1`).
- **Limitation:** Framework multipart buffering may briefly spool consented uploads to OS temp storage before route cleanup; this is documented explicitly in `NFR-2`/`R-06`.

---

## ADR-002: Ephemeral Process-Memory Session Store for MVP (Deferring PostgreSQL Persistence)

- **Status:** Accepted & Implemented (`apps/api/app/sessions/service.py`, `apps/client/src/features/session/`)
- **Context & Requirements:** `FR-6`, `FR-10`, `NFR-2`, `NFR-3`, `NFR-6`, and Component G effort constraint (`150 h` individual capacity). Live seated sessions require deterministic creation (`clientRequestId` idempotency, `409` conflict handling), pause exclusion, frozen finish retries, and sensitivity settings synchronization (`FR-6`), while durable multi-user history and accounts (`FR-10`) require authentication, migrations, and Kazakhstan Law No. 94-V personal-data retention controls.

### Options Considered

| Option | Description | Alignment with Requirements | Costs & Limitations |
| :--- | :--- | :--- | :--- |
| **Option A: Full PostgreSQL + User Accounts in MVP** | Provision PostgreSQL, SQLAlchemy/Alembic migrations, JWT/bcrypt auth, per-user ownership checks, and retention/deletion APIs immediately. | Covers `FR-10` in addition to `FR-6`. | Adds **28 h** (`BL-16`), pushing total effort to `206 h > 150 h` individual capacity, and increases deployment/setup friction (`NFR-6`) plus immediate personal-data storage compliance surface (`R-06`). |
| **Option B: Local SQLite Database** | Persist single-user sessions locally in an embedded SQLite file inside Electron/FastAPI. | Survives process restarts with low setup overhead. | Still adds schema migrations, local file deletion/consent lifecycle, and requires a later migration to PostgreSQL for multi-user remote history (`FR-10`). |
| **Option C (Selected): Ephemeral Process-Memory Session Store** | Store `SessionSummary`, `clientRequestId` idempotency keys, and sensitivity settings in a clean in-memory service behind Pydantic contracts (`apps/api/app/sessions/service.py`). | **Satisfies `FR-6`, `NFR-2`, `NFR-3`, `NFR-6`** within the `134 h` MVP budget; zero personal data persisted on disk. | All session records and idempotency keys are lost when the FastAPI process restarts; supports single-process local execution only; does not provide cross-session history or multi-user authentication until post-MVP (`FR-10`). |

### Decision & Justification
**Selected Option C (Ephemeral Process-Memory Session Store).** Isolating storage behind `apps/api/app/sessions/service.py` lets the MVP fully verify idempotent session lifecycle semantics, frozen finish retries, pause accounting, and sensitivity validation (`FR-6`, `13` passing API tests + `14` client session tests) with zero database installation overhead (`NFR-6`) and minimal personal-data exposure (`NFR-2`). Deferring PostgreSQL (`FR-10`) directly resolves the 56-hour individual schedule overrun documented in Component G.

### Consequences & Limitations
- **Limitation 1 (Volatility):** Restarting FastAPI clears all session summaries and retry keys; client UI explicitly presents Sessions as latest-run summary rather than durable cloud history.
- **Limitation 2 (Single-worker constraint):** Process-memory state cannot be shared across multiple Uvicorn worker processes; moving to multi-worker or multi-user deployment requires swapping `service.py` for PostgreSQL + Alembic migrations (`FR-10`).

---

## ADR-003: Explicit 4-Category Frame-Quality Gate Upstream of 250 ms EMA Posture Smoothing

- **Status:** Accepted & Implemented (`apps/client/src/features/quality/`, `apps/client/src/features/assessment/`, PR #7 & PR #8)
- **Context & Requirements:** `FR-3`, `FR-4`, `FR-5`, `NFR-1`, `NFR-4`, `NFR-5`. Raw MediaPipe landmarks fluctuate under dim lighting, partial occlusions, or oblique camera angles (`R-01`, `R-05`). Feeding corrupted landmarks directly into a posture classifier or temporal filter causes stale green `GOOD POSTURE` states (`NFR-4`) or noisy false alerts (`FR-4`, `FR-5`).

### Options Considered

| Option | Description | Alignment with Requirements | Costs & Limitations |
| :--- | :--- | :--- | :--- |
| **Option A: Raw Unsmoothed Thresholding Only (`B0`)** | Compare every detected frame's landmarks directly against reference thresholds without quality gating or temporal filtering. | Simplest code; zero filter lag (`NFR-1`). | **Fails `FR-4` and `NFR-4`**: single-frame jitter triggers false transitions, and occluded/dark frames can produce misleading posture states without actionable user guidance. |
| **Option B: Trained End-to-End Neural Posture Classifier** | Replace explicit geometric rules with an MLP/KAN/CNN trained on labeled posture videos (as in [6], [7]). | Can learn nonlinear multi-joint patterns from large datasets. | Lacks an adequate subject-disjoint desk dataset during PA2, sacrifices transparent unit-based explanations (`FR-5`, `NFR-5`), and still fails silently on clipped/dark inputs without quality gating. |
| **Option C (Selected): 4-Category Frame-Quality Gate + 250 ms EMA (with `B0` Preserved)** | Gate every frame through `Frame-Quality Gate` (visibility, coverage, Rec. 601 lighting/contrast, camera position); `UNUSABLE` immediately forces `NO_DATA`, clears green state, and resets the `250 ms` EMA filter; preserve unsmoothed `analyzePosture` (`B0`) for controlled evaluation. | **Satisfies `FR-3`, `FR-4`, `FR-5`, `NFR-4`, `NFR-5`** and directly answers `RQ1` via controlled `B0` vs. EMA comparison. | `250 ms` EMA introduces slight transition response lag (`R-05`); pixel-level Rec. 601 lighting sampling adds minor per-frame canvas CPU overhead (`R-04`); experimental thresholds require empirical tuning in Sprint 5. |

### Decision & Justification
**Selected Option C (4-Category Frame-Quality Gate + 250 ms EMA with `B0` Preserved).** Separating frame observability (`Frame-Quality Gate`, `FR-4`) from reference-relative posture scoring (`Posture Assessment Engine`, `FR-5`) guarantees fail-safe behavior: bad lighting, clipping, or missing landmarks immediately clear stale green states to `NO_DATA` and show human-readable recovery hints (`NFR-4`, `NFR-5`). Keeping the unsmoothed `B0` function alongside the `250 ms` EMA path enables exact replay comparison on identical observations for `RQ1`.

### Consequences & Limitations
- **Cost 1 (Transition latency):** EMA smoothing dampens jitter at the cost of a small detection/return delay, which must be measured quantitatively in Sprint 5 (`BL-14`).
- **Cost 2 (Experimental thresholds):** Default lighting (`20–245`), visibility (`0.60`/`0.72`), and posture (`6 deg`, `0.12`, `0.15`) thresholds are engineering baselines, not clinically validated standards; they remain configurable via Low/Normal/High sensitivity presets (`FR-5`).
