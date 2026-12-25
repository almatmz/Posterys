# Component G — Effort Estimate and Sprint Plan

- **Author & Sole Individual Developer (Course Assessment):** Diana Sabulla (SE-2401)
- **Supervisor:** Talapiden Kulash
- **Planning Window:** 10 Weeks — **14 December 2026 to 22 February 2027** (5 two-week sprints)
- **Date:** 24 December 2026

---

## 1. Available Capacity by Member (PA2 §4.7(a))

| Team Member (Individual Project) | Academic Group | Available Hours / Week | Planning Horizon | Total Available Capacity |
| :--- | :---: | :---: | :---: | :---: |
| **Diana Sabulla** | SE-2401 | **15 h / week** | 10 weeks (5 sprints × 2 weeks) | **150 hours** (`30 h / sprint`) |

*(Note: The PA2 specification allocates ~13 h/week as the baseline course study load; Diana allocates 15 h/week consistently across the 10-week capstone execution period, aligned with the 150 h per-student capacity in the Posterys graduation project plan.)*

---

## 2. Effort vs. Capacity Comparison & Scope Reduction Decision (PA2 §4.7(b))

| Scope Scenario | Included Backlog Items | Total Estimated Effort | Available Capacity | Balance / Variance | Decision |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Original PA1 Full Scope** | `BL-01` – `BL-18` (`FR-1`–`FR-12`, `NFR-1`–`NFR-6`) | **206 hours** | 150 hours | **-56 hours (Over Capacity — NOT FEASIBLE)** | Scope reduction required per PA2 §4.7 |
| **Reduced Individual MVP (`Must` Only)** | `BL-01` – `BL-15` (`FR-1`–`FR-9`, `NFR-1`–`NFR-6`) | **134 hours** | 150 hours | **+16 hours contingency buffer (89.3% load)** | **APPROVED MVP BASELINE** |

### Explicit Scope Reduction Rationale (Reflected in Report Section I.B)
Because implementing all PA1 objectives (`206 h`) exceeds Diana's `150 h` individual capacity by `56 h`, three lower-priority capabilities are explicitly deferred from the `Must` MVP to post-MVP (`Should` / `Could`):
1. **`BL-16` (`FR-10`, `Should`, 28 h):** Consented PostgreSQL user accounts, persistent multi-user history, and deletion (replaced in MVP by ephemeral process-memory sessions per `ADR-002`).
2. **`BL-17` (`FR-11`, `Should`, 16 h):** Preventive ergonomic exercise library and exportable PDF assessment reports.
3. **`BL-18` (`FR-12`, `Could`, 28 h):** Guided side-view foot-arch screening (*pes planus* / *pes cavus*), which additionally requires a separate radiographically calibrated dataset (as highlighted by [9]).

This reduction lowers committed `Must` effort to **134 hours**, leaving **16 hours** of explicit risk/defect reserve (`10.7%` buffer), which fully covers the `12.6` expected rework hours of the top 3 risks (`R-01`, `R-02`, `R-03`).

---

## 3. Two-Week Sprint Plan with Milestones (PA2 §4.7(c)–(d))

| Sprint & Dates | Sprint Goal | Assigned Owner | Backlog Items (`Must`) | Planned Effort | Sprint Capacity | Buffer | Milestone / Exit Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Sprint 1**<br>14 Dec – 27 Dec 2026 | Deliver local webcam lifecycle, 33-landmark MediaPipe Pose Worker, and POST-19 Frame-Quality Gate PoC with automated tests. | Diana Sabulla | `BL-01` (8 h), `BL-02` (8 h), `BL-03` (12 h) | **28 h** | 30 h | 2 h | **PA2 Package & Design Review (24–27 Dec 2026):** Running PoC (`e02e661`), `127` passing automated tests, C4/UML diagrams & ADRs. |
| **Sprint 2**<br>28 Dec 2026 – 10 Jan 2027 | Finalize front-view reference calibration, 250 ms EMA smoothing vs. `B0` baseline, sensitivity presets, and idempotent session sync. | Diana Sabulla | `BL-04` (8 h), `BL-05` (10 h), `BL-06` (10 h) | **28 h** | 30 h | 2 h | **Live Seated Core Freeze (10 Jan 2027):** Verified calibration, EMA/sensitivity controls, and session conflict tests (`T-03`, `T-05`, `T-06`). |
| **Sprint 3**<br>11 Jan – 24 Jan 2027 | Complete consented photo upload lifecycle, server-side JPEG/PNG validation, 2D front-view posture indicators, and Electron/API security hardening. | Diana Sabulla | `BL-07` (8 h), `BL-08` (14 h), `BL-09` (6 h) | **28 h** | 30 h | 2 h | **Milestone: Midterm Review (MTR) — 18 Jan 2027:** Working live monitoring + consented photo quality/2D indicator pipeline demo & security check (`T-07`, `T-08`, `T-15`). |
| **Sprint 4**<br>25 Jan – 07 Feb 2027 | Implement active-desktop posture reminders (`T=10 s`, `C=60 s`), offline Electron audit, accessibility verification, and 30-min stability run. | Diana Sabulla | `BL-10` (10 h), `BL-11` (6 h), `BL-12` (6 h), `BL-13` (6 h) | **28 h** | 30 h | 2 h | **MVP Feature Complete (07 Feb 2027):** Active-desktop reminders, offline network audit (`0` live uploads), 390 px accessibility, and 30-min crash-free log (`T-09`, `T-14`, `T-16`, `T-17`). |
| **Sprint 5**<br>08 Feb – 22 Feb 2027 | Execute 60 s 640x480 FPS/p95 latency benchmark, subject-disjoint `B0` vs. EMA evaluation, clean-checkout reproducibility audit, and final report. | Diana Sabulla | `BL-14` (12 h), `BL-15` (10 h) | **22 h** | 30 h | 8 h | **Milestone: Final Defense — 22 Feb 2027:** Measured `NFR-1` & `RQ1`/`RQ2` results, reproducible CI/release tag, completed IEEE report & defense slides (`T-13`, `T-18`). |
| **Total (5 Sprints)** | **Complete Verified Individual MVP** | **Diana Sabulla** | **`BL-01` – `BL-15` (15 `Must` items)** | **134 h** | **150 h** | **16 h** | **MTR (18 Jan 2027) & Final Defense (22 Feb 2027)** |

---

## 4. Key Milestones Calendar

| Date | Milestone | Required Deliverable / Gate |
| :--- | :--- | :--- |
| **24 Dec 2026** | **PA2 Submission & PoC Freeze** | Complete `docs/pa2/` (A–I), IEEE report Sections I.B/II/III/IV/VIII/IX, 9-slide deck, `127/127` passing automated tests. |
| **18 Jan 2027** | **Midterm Review (MTR)** | Integrated live seated monitoring (`FR-1`–`FR-6`) + consented JPEG/PNG validation & initial 2D photo indicators (`FR-7`, `FR-8`) + security checks (`NFR-3`). |
| **07 Feb 2027** | **MVP Code Freeze** | All 15 `Must` backlog items (`BL-01`–`BL-15`) implemented; active-desktop reminders (`FR-9`) and 30-min stability verified (`NFR-4`). |
| **22 Feb 2027** | **Final Capstone Defense** | Full evaluation results (`RQ1`, `RQ2`, `NFR-1`), reproducibility verification (`NFR-6`), complete IEEE paper, and live demonstration. |
