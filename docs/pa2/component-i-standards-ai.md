# Component I — Standards Mapping, National Requirements Check, and AI Use Statement

- **Author:** Diana Sabulla (SE-2401, `240687@astanait.edu.kz`)
- **Supervisor:** Talapiden Kulash
- **Date:** 24 December 2026

---

## 1. Mapping to International Software Engineering Standards (PA2 §4.9(a))

*Transparency note:* The mappings below rely strictly on the official **public ISO catalogue overviews** of ISO/IEC/IEEE 29148:2018 and ISO/IEC/IEEE 42010:2022; full paid ISO texts were not purchased, and no formal clause-by-clause conformity certification is claimed.

### 1.1 Selected Requirements Mapped to ISO/IEC/IEEE 29148:2018 (Public Overview)
*Public scope:* *Systems and software engineering — Life cycle processes — Requirements engineering* defines requirements engineering processes, well-formed requirement characteristics (necessary, singular, verifiable, unambiguous, traceable), and SRS information items.

| ISO/IEC/IEEE 29148:2018 Public Guidance Area | Mapped Posterys Requirements | How Applied in PA2 | Evidence Path |
| :--- | :--- | :--- | :--- |
| **Unambiguous, verifiable requirements & acceptance conditions** | `FR-1`, `FR-4`, `FR-5`, `FR-6`, `NFR-1`, `NFR-4` | Replaced subjective terms ("fast", "reliable") with explicit pass/fail bounds (`<= 2.0 s` camera release, `visibility < 0.60`, `brightness < 20`/`> 245`, `>= 5 FPS`, `p95 < 500 ms`, `30-min` 0-crash run). | `docs/pa2/component-a-srs.md` |
| **Stakeholder & operational boundary definition** | `FR-7`, `FR-10`, `FR-12`, `NFR-2` | Separated primary users (students/office workers), clinical non-diagnosis boundaries (`Won't` in `BL-19`), and MVP vs. post-MVP scope (`FR-10`–`FR-12`). | `docs/pa2/component-a-srs.md`, `component-b-backlog.md` |
| **Bidirectional traceability & verification linkage** | All `FR-1`–`FR-12`, `NFR-1`–`NFR-6` | Every requirement carries a unique ID mapped 1-to-1 to a Backlog Item (`BL-*`), Architecture Component, and Test ID (`T-01`–`T-18`). | `docs/pa2/component-h-traceability.md` |

### 1.2 Selected Architecture Views Mapped to ISO/IEC/IEEE 42010:2022 (Public Overview)
*Public scope:* *Software, systems and enterprise — Architecture description* defines architecture descriptions via stakeholders, concerns, architecture viewpoints, architecture views, model kinds, and architecture rationale.

| ISO/IEC/IEEE 42010:2022 Public Concept | Mapped Posterys Artifact | Stakeholders & Concerns Addressed | Evidence Path |
| :--- | :--- | :--- | :--- |
| **Context & Container Viewpoints** | C4 Level 1 Context (`01-c4-context.png`) & C4 Level 2 Container (`02-c4-container.png`) | Users (camera privacy, offline availability), Developer (code modularity & boundary enforcement), Assessors (1-to-1 code traceability). | `docs/pa2/component-d-architecture.md` |
| **Behavioral & Data-Contract Viewpoints** | UML 2.5 Sequence (`03-uml-sequence.png`) & UML Class Data Model (`04-uml-data-model.png`) | Developer & Evaluators (deterministic session lifecycle, `UNUSABLE -> NO_DATA` safety branch, explicit non-persistence of raw frames). | `docs/pa2/component-d-architecture.md` |
| **Architecture Rationale & Trade-Offs** | `ADR-001` (Hybrid Local/Server), `ADR-002` (Ephemeral Memory Store), `ADR-003` (Quality Gate + 250 ms EMA) | Supervisor & Assessors (justification tied directly to `FR-*`/`NFR-*` with >= 2 rejected feasible alternatives and documented costs). | `docs/pa2/component-e-adrs.md` |

---

## 2. Check of Applicable National Requirements & University Ethics (PA2 §4.9(b))

This applicability check was reviewed with the graduation project supervisor (**Talapiden Kulash**) and aligned with the Posterys team's compliance baseline (`docs/requirements.md` §9).

| Legal / Regulatory Basis | Applicable Provision & Scope | Project Compliance Action & Design Impact | Status (24 Dec 2026) |
| :--- | :--- | :--- | :--- |
| **Law of the Republic of Kazakhstan No. 94-V (21 May 2013, as amended)** — *On Personal Data and their Protection* | **Articles 7–8 (Consent & collection conditions):** Collection/processing of personal and biometric/image data requires explicit, verifiable consent specifying purpose, duration, and withdrawal. | **Live webcam frames remain strictly on-device (`NFR-2`)** — no remote biometric collection occurs during seated monitoring. Uploaded photos require an explicit UI consent checkbox before `POST /api/v1/assessments/images` (`FR-7`). Before any human-subject evaluation pilot in Sprint 5, a separate written informed-consent form will be signed. | Technical consent gates implemented (`FR-7`, `NFR-2`); pilot written consent form scheduled pre-Sprint 5. |
| **Law of the Republic of Kazakhstan No. 94-V** | **Articles 7, 11, 12, 14, 16, 22 (Data minimization, protection, local storage & retention):** Collect only minimum data necessary, restrict access, store personal data databases in Kazakhstan, and delete upon purpose completion. | MVP stores **zero raw photos/videos** and keeps aggregate `SessionSummary` counters purely in local process memory (`ADR-002`). No foreign cloud upload is performed. Participant media and consent forms are strictly excluded from Git repositories, logs, and public screenshots. | Enforced by MVP architecture (`ADR-001`, `ADR-002`); pre-pilot check required if recordings are retained. |
| **Law of the Republic of Kazakhstan No. 94-V** | **Article 10-1 (Operator notification):** Verify operator obligations if personal data databases are established. | Confirmed that ephemeral local-only MVP creates no centralized personal-data database; applicability must be re-verified with university leadership before any deployed multi-user PostgreSQL service (`FR-10`). | Documented as post-MVP / pre-deployment gate. |
| **Astana IT University Research Ethics Committee Regulations (`DP-AITU-88`, rev. 2, 2021)** | **Clauses 23, 26, 40 & Appendix:** Defines student research ethics review/exemption routes and required submission documents before human-participant studies. | Current PA2 PoC uses exclusively synthetic fixtures and a public SHA-256-pinned sample image (`0` human subjects). Prior to executing the Sprint 5 3-person feasibility pilot (`BL-14`), Diana Sabulla and supervisor **Talapiden Kulash** will confirm the applicable AITU ethics route (exemption or committee review) and obtain informed consent; if not approved in time, evaluation will rely solely on author self-captures and synthetic tests and report that limitation honestly. | Reviewed with supervisor Talapiden Kulash; no ethics exemption or volunteer pilot is prematurely claimed. |
| **Non-Medical Device Boundary (Kazakhstan Healthcare Code)** | Software is **not** a certified medical device or clinical diagnostic instrument. | All UI screens, `QualityPanel.tsx`, `ResultsPage.tsx`, and documentation display an explicit non-medical disclaimer (`NON_MEDICAL_QUALITY_DISCLAIMER`); clinical diagnosis, EMG, and radiographic equivalence are excluded (`BL-19`). | Implemented in UI and verified by automated test (`frame-quality.test.ts`). |

---

## 3. AI Use Statement

In accordance with Astana IT University academic integrity guidelines and PA2 Section 6:

- **AI Tools Used:**
  1. **OpenAI ChatGPT / Codex** (during Posterys team repository development, Dec 2026) — assisted with React/TypeScript/FastAPI scaffolding, geometry/session unit test drafting, and shared team documentation structuring (logged in repository `docs/ai-log.md`).
  2. **Google Antigravity AI Coding Assistant** (during POST-19 & PA2 preparation, Dec 2026) — assisted with structuring the PA2 individual components (`docs/pa2/component-a..i`), verifying automated test execution (`127/127` passing tests), drafting Overleaf LaTeX tables and SVG architecture diagrams, and organizing the 9-slide design review presentation.
- **Human Verification & Authorship Responsibility:** All requirements, scope-reduction decisions, risk probabilities/calculations, architectural trade-offs, POST-19 frame-quality thresholds, and legal/ethics checks were reviewed, validated against the live `almatmz/Posterys` codebase (`e02e661`), and finalized by **Diana Sabulla**. Key development prompts are archived in `docs/ai-log.md` in the project repository.
