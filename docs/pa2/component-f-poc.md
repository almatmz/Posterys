# Component F — Proof of Concept (PoC) Report

- **Author:** Diana Sabulla (SE-2401)
- **Date:** 24 December 2026
- **Repository & Verified Commit:** <https://github.com/almatmz/Posterys> @ `e02e661` (*Merge pull request #8 from almatmz/feature/POST-19-frame-quality-gate*)
- **Riskiest Technical Part Validated:** Local on-device MediaPipe 33-landmark pose extraction combined with deterministic 4-category Frame-Quality Gating (person visibility, frame coverage, Rec. 601 grayscale lighting/contrast, camera position) and an aligned FastAPI image-quality boundary — without transmitting live camera frames over the network (`R-01`, `R-04`, `R-06`).

---

## 1. Technical Question

Can a hybrid browser/Electron client run MediaPipe Pose Landmarker Lite (33 landmarks) locally inside a sandboxed Web Worker and gate every frame through deterministic visibility, coverage, Rec. 601 lighting/contrast, and camera-position checks (`POST-19`) — clearing stale `GOOD POSTURE` states to `NO_DATA` on unusable frames while maintaining Rec. 601 lighting parity with the FastAPI image validation endpoint (`POST-16`) and zero live-frame network uploads?

---

## 2. Pass Conditions

1. **Local pose & zero-upload boundary:** Local MediaPipe worker returns 33 landmarks on the SHA-256-pinned sample in both Chromium and sandboxed Electron (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`) with `0` non-GET / live-frame network uploads.
2. **Deterministic quality gating (`POST-19`):** Unusable inputs (no person, visibility `< 0.60`, resolution `< 320 px`, clipped landmarks, `brightness < 20` or `> 245`, `contrast < 10`, oblique/inverted angle) return `status = UNUSABLE`, `suitableForAssessment = false`, immediately clear `GOOD POSTURE` to `NO_DATA`, and emit actionable recovery hints + non-medical disclaimer.
3. **Client/server parity & input bounds (`POST-16`):** Client `lighting-sampler.ts` Rec. 601 grayscale brightness/contrast matches FastAPI `apps/api/app/media/validation.py` (Pillow `convert("L")`), and invalid/oversized uploads are rejected server-side.
4. **Automated test execution:** All automated client, API, and legacy test suites execute cleanly from README instructions with `>= 2` passing automated tests (PA2 individual minimum).

---

## 3. Executed Verification & Automated Test Results (24 December 2026)

All suites were executed directly against commit `e02e661` in the project repository (Ubuntu 24.04 Linux x64, Node.js 22 / Vitest 5.1.2, Python 3.12.16 / pytest 9.2.0):

| Test Suite | Command (from Repository Root) | Files | Passed | Failed | Runtime | Key Risk Behaviours Verified |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Client Unit & Contract Suite (`Vitest`)** | `npm --prefix apps/client test` | 11 | **102** | **0** | 1.79 s | **25 tests in `frame-quality.test.ts`** (Diana's POST-19: visibility, resolution/clipping/distance, Rec. 601 pixel sampler, lighting/contrast thresholds, camera tilt/oblique/inverted, hints, non-medical disclaimer, schema), 18 `geometry.test.ts`, 14 `image-assessment-request.test.ts` (consent/abort/30 s timeout), 12 `camera-lifecycle.test.ts`, 7 `live-session.test.ts`, 7 `session-api.test.ts`, 5 `contracts.test.ts`, 4 `live-posture.test.ts` (250 ms EMA + sensitivity), 4 `pose-lifecycle.test.ts`, 3 `assessment.test.ts`, 3 `measurement-comparison.test.ts`. |
| **FastAPI Backend Suite (`pytest`)** | `uv run --frozen --project apps/api pytest apps/api/tests -v` | 3 | **13** | **0** | 2.32 s | **2 tests in `test_media_quality.py`** (usable, dark, overexposed, low-light, low-contrast, low-resolution image thresholds & `/api/v1/assessments/images` route), 5 `test_health.py` (CORS allowlist, error schema, no live upload route), 6 `test_sessions.py` (idempotency, `409` conflicts, sensitivity settings). |
| **Legacy Prototype Suite (`unittest`)** | `python3 -m unittest discover -s legacy/python-prototype/tests -v` | 2 | **12** | **0** | 0.01 s | Aspect-ratio geometry, 3 s calibration, missing-landmark rejection, scale/translation invariance. |
| **Total Executed Live Today (24 Dec 2026)** | — | **16** | **127** | **0** | **4.12 s** | **100% pass rate** (far exceeding PA2 minimum of 2 automated tests). |

*Additional recorded native/browser verification in `docs/evaluation-plan.md` (20 Dec 2026 Windows x64 baseline, plus 6 Playwright E2E spec files with 20 scenarios including `apps/client/e2e/frame-quality.spec.ts`):*
- **Chromium & Built Electron Smoke (Windows x64, AMD Ryzen 7 7435HS):** 33 sample landmarks detected locally; `sandbox=true`, `contextIsolation=true`, `nodeIntegration=false`, microphone permission denied, `0` non-GET requests during sample inference.

---

## 4. How to Reproduce (README Instructions)

```bash
# 1. Install dependencies & run Client unit/contract tests (102 passed)
npm --prefix apps/client ci
npm --prefix apps/client test

# 2. Run FastAPI backend tests (13 passed)
uv run --frozen --project apps/api pytest apps/api/tests -v

# 3. Run legacy geometry/config tests (12 passed)
python3 -m unittest discover -s legacy/python-prototype/tests -v
```

*(Full Web/Desktop launch and Playwright E2E setup including `npm run setup:assets` with pinned SHA-256 checksums are documented in `README.md` and `docs/web-desktop-scaffold.md`.)*

---

## 5. Result and Effect on Design

- **PoC Verdict:** **PASSED** on all functional, contract, quality-gating, and zero-upload assertions.
- **Concrete Effects on System Design:**
  1. **Confirmed Hybrid Boundary (ADR-001):** Running MediaPipe Pose Lite inside `Pose Worker` with local SHA-256 assets proved viable in both Chromium and sandboxed Electron, locking in the client-only live processing boundary.
  2. **Unified Client/Server Quality Schema (ADR-003):** Implementing `lighting-sampler.ts` using exact Rec. 601 weights (`0.299R + 0.587G + 0.114B`) aligned client live warnings with FastAPI Pillow `convert("L")` quality responses under one shared `FrameQualityAssessment` contract (`contracts/types.ts`, `contracts/posterys.schema.json`).
  3. **Identified Remaining Gaps for Sprints 3–5:** The PoC deliberately exposed two unmeasured/incomplete items that directly shaped our Sprint Plan (Component G): (a) FastAPI `/api/v1/assessments/images` currently returns image quality with `NO_DATA` / `NOT_EVALUATED` posture status until server 2D indicators are connected in **Sprint 3 (`BL-08`)**, and (b) steady-state 60 s FPS/p95 latency (`NFR-1`) and 30-min native endurance (`NFR-4`) still require live hardware instrumentation in **Sprints 4–5 (`BL-13`, `BL-14`)**.
