# Component H — End-to-End Traceability Matrix

- **Author:** Diana Sabulla (SE-2401)
- **Date:** 24 December 2026
- **Coverage Rule (PA2 §4.8):** Every requirement (`FR-1`–`FR-12`, `NFR-1`–`NFR-6`) has exactly one row linking it to a Backlog Item (`BL-*`), Architecture Component(s) (names identical to Component D diagrams and source code), and a Test Identifier (`T-01`–`T-18`). Zero requirements lack a test; zero architecture components exist without serving at least one requirement.

---

## Complete Traceability Table (All 18 Requirements)

| Req ID | Priority | Backlog ID (YouTrack) | Architecture Component(s) *(Exact Code Names)* | Test ID | Verification Artifact / Test Path | Status (24 Dec 2026) |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| **FR-1** | Must | `BL-01` (`POST-15/18`) | `Camera Service`, `React Pages`, `Electron Main Shell` | `T-01` | `apps/client/src/tests/camera-lifecycle.test.ts` (12 tests); `apps/client/e2e/camera-integration.spec.ts` | Automated pass; timed 10-cycle physical check Sprint 4 |
| **FR-2** | Must | `BL-02` (`POST-15`) | `Pose Worker`, `Local Model & WASM Assets` | `T-02` | `apps/client/src/tests/pose-lifecycle.test.ts` (4 tests); `apps/client/scripts/smoke-desktop.mjs` (33 landmarks) | Automated & sample smoke pass |
| **FR-3** | Must | `BL-04` (`POST-14/17`) | `Posture Assessment Engine`, `React Pages` | `T-03` | `apps/client/src/tests/assessment.test.ts` (3 tests); `apps/client/e2e/sessions.spec.ts` | Automated pass; physical walkthrough Sprint 2 |
| **FR-4** | Must | `BL-03` (`POST-19`) | `Frame-Quality Gate`, `React Pages` | `T-04` | `apps/client/src/tests/frame-quality.test.ts` (25 tests); `apps/client/e2e/frame-quality.spec.ts` (2 specs) | **Merged & passing (PR #8, `e02e661`)** |
| **FR-5** | Must | `BL-05` (`POST-17`) | `Posture Assessment Engine`, `Session Controller`, `FastAPI Sessions Module` | `T-05` | `apps/client/src/tests/geometry.test.ts` (18), `live-posture.test.ts` (4), `measurement-comparison.test.ts` (3); `apps/client/e2e/posture-settings.spec.ts` | **Merged & passing (PR #7, `2745b93`)** |
| **FR-6** | Must | `BL-06` (`POST-14/17`) | `Session Controller`, `FastAPI Sessions Module`, `Process-Memory Session Store` | `T-06` | `apps/client/src/tests/live-session.test.ts` (7), `session-api.test.ts` (7); `apps/api/tests/test_sessions.py` (6) | Automated pass |
| **FR-7** | Must | `BL-07` (`POST-16/21`) | `Image Request Controller`, `FastAPI Media Module`, `React Pages` | `T-07` | `apps/client/src/tests/image-assessment-request.test.ts` (14 tests); `apps/client/e2e/uploads.spec.ts` (5 specs) | Automated pass; upload progress polish Sprint 3 |
| **FR-8** | Must | `BL-08` (`POST-16/20/22`) | `FastAPI Media Module`, `Frame-Quality Gate`, `React Pages` | `T-08` | `apps/api/tests/test_media_quality.py` (2 tests); `apps/client/src/tests/contracts.test.ts` (5 tests) | Quality & validation pass; server 2D posture indicators Sprint 3 |
| **FR-9** | Must | `BL-10` (`POST-24`) | `Electron Main Shell`, `Posture Assessment Engine`, `React Pages` | `T-09` | Planned: `apps/client/src/tests/reminders.test.ts` + Windows native OS notification verification (`T=10 s`, `C=60 s`) | Planned for Sprint 4 |
| **FR-10** | Should *(Post-MVP)* | `BL-16` (`POST-23/25`) | `FastAPI Sessions Module`, `React Pages` *(Future: PostgreSQL)* | `T-10` | Planned post-MVP: API auth/ownership (`401`/`403`) & 8/2/3-min statistics fixture (`20%` deviation) | Deferred post-MVP (Component G scope reduction) |
| **FR-11** | Should *(Post-MVP)* | `BL-17` *(Post-MVP)* | `React Pages`, `FastAPI Sessions Module` | `T-11` | Planned post-MVP: UI-to-PDF value parity & separate image-consent flag test | Deferred post-MVP (Component G scope reduction) |
| **FR-12** | Could *(Post-MVP)* | `BL-18` *(Post-MVP)* | `Image Request Controller`, `FastAPI Media Module` | `T-12` | Planned post-MVP: side-view foot-arch validation fixture & radiographic disclaimer check | Deferred post-MVP (Component G scope reduction) |
| **NFR-1** | Must | `BL-14` (`POST-10/17`) | `Pose Worker`, `Frame-Quality Gate`, `Posture Assessment Engine` | `T-13` | Planned Sprint 5: 60 s 640x480 throughput (`>=5 FPS`) & `p95 < 500 ms` latency benchmark harness (`docs/evaluation-plan.md` §7) | Protocol frozen; execution Sprint 5 |
| **NFR-2** | Must | `BL-11` (`POST-15/25`) | `Pose Worker`, `Electron Main Shell`, `Session Controller`, `Local Model & WASM Assets` | `T-14` | `apps/api/tests/test_health.py` (`test_camera_upload_is_not_a_live_api`); planned Sprint 4 offline Electron network/storage audit | API boundary pass; offline native audit Sprint 4 |
| **NFR-3** | Must | `BL-09` (`POST-15/22`) | `Electron Main Shell`, `FastAPI Media Module`, `FastAPI Sessions Module` | `T-15` | `apps/api/tests/test_health.py` (5 tests); `apps/client/scripts/smoke-desktop.mjs` (`sandbox`, `contextIsolation`, mic denied) | Core pass; full boundary matrix Sprint 3 |
| **NFR-4** | Must | `BL-13` (`POST-18/19`) | `Camera Service`, `Pose Worker`, `Frame-Quality Gate`, `Session Controller` | `T-16` | `frame-quality.test.ts` (clears green to `NO_DATA`), `pose-lifecycle.test.ts`; planned Sprint 4 30-min native endurance test | Failure slices pass; 30-min run Sprint 4 |
| **NFR-5** | Must | `BL-12` (`POST-18/19`) | `React Pages`, `Frame-Quality Gate` | `T-17` | `apps/client/e2e/scaffold.spec.ts` (390 px overflow check); `QualityPanel.tsx` text badges; full keyboard walkthrough Sprint 4 | Partial pass; full keyboard audit Sprint 4 |
| **NFR-6** | Must | `BL-15` (`POST-11/12`) | `React Pages`, `FastAPI Sessions Module`, `FastAPI Media Module` | `T-18` | `.github/workflows/scaffold.yml`; 24 Dec 2026 clean suite run (**127/127 passed**: 102 client + 13 API + 12 legacy) | Automated baseline pass; final release audit Sprint 5 |

---

## Architecture Component Coverage Check (Zero Orphan Components)

Every one of the **10 architecture components** in Component D (`02-c4-container.png`) + supporting local stores is verified below:
1. `React Pages` -> `FR-1`, `FR-3`, `FR-4`, `FR-7`, `FR-8`, `FR-9`, `FR-10`, `FR-11`, `NFR-5`, `NFR-6`
2. `Camera Service` -> `FR-1`, `NFR-4`
3. `Pose Worker` -> `FR-2`, `NFR-1`, `NFR-2`, `NFR-4`
4. `Frame-Quality Gate` -> `FR-4`, `FR-8`, `NFR-1`, `NFR-4`, `NFR-5`
5. `Posture Assessment Engine` -> `FR-3`, `FR-5`, `FR-9`, `NFR-1`
6. `Session Controller` -> `FR-5`, `FR-6`, `NFR-2`, `NFR-4`
7. `Image Request Controller` -> `FR-7`, `FR-12`
8. `Electron Main Shell` -> `FR-1`, `FR-9`, `NFR-2`, `NFR-3`
9. `FastAPI Sessions Module` (+ `Process-Memory Session Store`) -> `FR-5`, `FR-6`, `FR-10`, `FR-11`, `NFR-3`, `NFR-6`
10. `FastAPI Media Module` -> `FR-7`, `FR-8`, `FR-12`, `NFR-3`, `NFR-6`
11. `Local Model & WASM Assets` -> `FR-2`, `NFR-2`

*Empty cells check:* There are **0 empty cells** in the traceability table; every deferred post-MVP requirement (`FR-10`, `FR-11`, `FR-12`) carries a defined test identifier (`T-10`–`T-12`) and explicitly explains its deferred verification status.
