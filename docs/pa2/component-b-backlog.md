# Component B — Prioritized Product Backlog

- **Author:** Diana Sabulla (SE-2401)
- **Task Board Source:** [Posterys YouTrack Board (`POST`)](https://wnxsts.youtrack.cloud/projects/POST/issues) (Diana's account: `belikeotall`) + GitHub Issues/PRs in <https://github.com/almatmz/Posterys>
- **Priority Scheme:** MoSCoW (`Must`, `Should`, `Could`, `Won't`)
- **MVP Boundary:** All items marked **`Must`** (`BL-01` through `BL-15`) constitute the bounded individual MVP (**134 hours** <= **150 hours** available capacity; see [`component-g-sprint-plan.md`](component-g-sprint-plan.md)).

> **Board Synchronization Rule (PA2 §4.2):** Every active backlog item below maps directly to its corresponding `POST-*` ticket on the Posterys YouTrack task board (or explicit post-MVP/out-of-scope boundary entry). No report-only phantom items are introduced; items outside the current YouTrack `POST-1..25` set (`BL-17`, `BL-18`, `BL-19`) are explicitly tagged as deferred/excluded post-MVP candidates derived from PA1 Objectives 2–4 so that the board and report remain 100% transparent.

---

## Ordered Product Backlog

| Order | Backlog ID | Req ID(s) | YouTrack / Board Link | User Story / Deliverable Summary | Priority | Est. (h) | Target Sprint | Current Status (24 Dec 2026) |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | **BL-01** | `FR-1` | `POST-15`, `POST-18` | Implement camera lifecycle service (Start, Pause, Resume, Stop, device switch, generation tokens, permission denial/disconnect recovery). | **Must** | 8 | Sprint 1 | Implemented & unit-tested (12 tests); physical-camera timing pending |
| 2 | **BL-02** | `FR-2` | `POST-15` | Integrate local MediaPipe Tasks Vision Pose Landmarker Lite (33 landmarks) in dedicated CPU Web Worker with SHA-256 pinned local WASM/model assets. | **Must** | 8 | Sprint 1 | Implemented & verified (33 landmarks on Chromium & Electron) |
| 3 | **BL-03** | `FR-4` | `POST-19` *(Diana)* | Implement 4-category Frame-Quality Gate (person visibility, coverage, Rec. 601 lighting/contrast sampler, camera position/angle), `NO_DATA` gating, UI recovery hints & non-medical disclaimer. | **Must** | 12 | Sprint 1 | **Merged (PR #8, `e02e661`)**; 25 client tests + 2 API tests + 2 E2E specs |
| 4 | **BL-04** | `FR-3` | `POST-14`, `POST-17` | Implement explicit front-view reference calibration (`>= 3 s`, `>= 15` stable frames, reset on gap `> 1 s`, Pause retention, Renew/Stop reset). | **Must** | 8 | Sprint 2 | Implemented & unit-tested; physical walkthrough scheduled |
| 5 | **BL-05** | `FR-5` | `POST-17` | Implement pixel-space posture geometry, `250 ms` time-based EMA smoothing, unsmoothed `B0` baseline preservation, and Low/Normal/High sensitivity presets. | **Must** | 10 | Sprint 2 | Implemented (PR #7, `2745b93`); 25 geometry/posture tests passing |
| 6 | **BL-06** | `FR-6` | `POST-14`, `POST-17` | Implement deterministic ephemeral session controller & FastAPI `/sessions` routes (idempotent `clientRequestId`, `409` conflicts, pause exclusion, frozen finish retries, `/settings` sync). | **Must** | 10 | Sprint 2 | Implemented & verified (14 client + 6 API tests passing) |
| 7 | **BL-07** | `FR-7` | `POST-16` *(Diana)*, `POST-21` | Implement local image preview, explicit processing consent gate, multipart upload controller, `AbortController` stale cancellation, and `30 s` timeout recovery. | **Must** | 8 | Sprint 3 | Core flow merged (PR #4, `8d7381d`, 14 tests); upload progress polish planned |
| 8 | **BL-08** | `FR-8` | `POST-16`, `POST-20`, `POST-22` *(Diana)* | Enforce server-side JPEG/PNG validation (`<= 10 MiB`, `<= 25 MP`, magic bytes), Rec. 601 quality response, and connect preliminary 2D front-view posture indicators (shoulder angle & horizontal head offset). | **Must** | 14 | Sprint 3 | Validation & Rec. 601 quality live; server 2D posture indicators scheduled Sprint 3 |
| 9 | **BL-09** | `NFR-3` | `POST-15`, `POST-22` *(Diana)* | Verify Electron security flags (`sandbox`, `contextIsolation`, `!nodeIntegration`, mic denial), FastAPI loopback binding, CORS allowlist, and upload boundary rejection matrix. | **Must** | 6 | Sprint 3 | Core checks passing (`test_health.py`, desktop smoke); full boundary matrix Sprint 3 |
| 10 | **BL-10** | `FR-9` | `POST-24` | Implement active-desktop OS posture reminders with enable/mute toggle, configurable sustained deviation duration `T` (`10 s`) and cooldown `C` (`60 s`), and `NO_DATA`/Pause suppression. | **Must** | 10 | Sprint 4 | Planned (UX spec ready; controller & bridge in Sprint 4) |
| 11 | **BL-11** | `NFR-2` | `POST-15`, `POST-25` *(Diana)* | Execute offline Electron verification after local asset setup, network traffic audit confirming `0` live uploads, and temporary-file cleanup verification. | **Must** | 6 | Sprint 4 | Planned for Sprint 4 |
| 12 | **BL-12** | `NFR-5` | `POST-18`, `POST-19` *(Diana)* | Complete accessibility audit: readable text labels for all states, keyboard/mouse `<= 2`-action Pause/Stop, and `0 px` horizontal overflow at `390 px` viewport. | **Must** | 6 | Sprint 4 | Narrow-viewport E2E & quality badges live; full keyboard audit Sprint 4 |
| 13 | **BL-13** | `NFR-4` | `POST-18`, `POST-19` *(Diana)* | Execute `30-minute` continuous monitoring stability test and verify camera-busy, disconnect, worker-stall, and API-outage recovery with no stale `GOOD POSTURE`. | **Must** | 6 | Sprint 4 | Failure slices unit-tested; timed 30-min native run in Sprint 4 |
| 14 | **BL-14** | `NFR-1` | `POST-10`, `POST-17` | Instrument `60 s` 640x480 steady-state throughput (FPS) and `p95` latency (`< 500 ms`), and run subject-disjoint feasibility evaluation comparing `B0` unsmoothed vs. `250 ms` EMA. | **Must** | 12 | Sprint 5 | Protocol frozen (`docs/evaluation-plan.md`); execution in Sprint 5 |
| 15 | **BL-15** | `NFR-6` | `POST-11`, `POST-12` | Execute clean-checkout reproducibility verification, full regression suite, CI evidence check, and final capstone report/defense preparation. | **Must** | 10 | Sprint 5 | Ongoing CI; final freeze in Sprint 5 |
| 16 | **BL-16** | `FR-10` | `POST-23`, `POST-25` *(Diana)* | Consented PostgreSQL user accounts, persistent session history, daily/weekly statistics, per-user ownership checks, and user-initiated deletion. | **Should** | 28 | Post-MVP | Deferred from individual MVP (exceeds 150 h capacity; active in diploma backlog) |
| 17 | **BL-17** | `FR-11` | Post-MVP *(PA1 Obj. 4)* | Preventive ergonomic exercise guidance library with source attribution and exportable PDF assessment reports with separate image consent. | **Should** | 16 | Post-MVP | Deferred from individual MVP due to 150 h capacity constraint |
| 18 | **BL-18** | `FR-12` | Post-MVP *(PA1 Obj. 3)* | Guided side-view foot-arch screening (`normal`, `pes planus`, `pes cavus`) with photogrammetric calibration disclaimer. | **Could** | 28 | Post-MVP | Deferred from individual MVP (requires dedicated annotated foot dataset) |
| 19 | **BL-19** | Out of scope | Out of scope *(PA1 §I.B)* | Clinical orthopedic diagnosis, EMG muscle-tension sensors, or mandatory RGB-D / wearable hardware integration. | **Won't** | 0 | Excluded | Explicitly out of scope for both course MVP and graduation project |

---

## Priority Effort Summary

| Priority Tier | Items | Total Effort (h) | Included in 10-Week MVP? |
| :--- | :---: | :---: | :---: |
| **Must** | `BL-01` – `BL-15` (15 items) | **134 h** | **Yes (MVP)** — fits within 150 h capacity (16 h reserve) |
| **Should** | `BL-16` – `BL-17` (2 items) | 44 h | No — deferred post-MVP via Component G scope reduction |
| **Could** | `BL-18` (1 item) | 28 h | No — deferred post-MVP |
| **Won't** | `BL-19` (1 item) | 0 h | Excluded by project charter |
| **Total (All Candidates)** | **19 items** | **206 h** | **MVP committed: 134 h / 150 h (89.3% utilization)** |
