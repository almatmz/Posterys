# Component C — Risk Register and Financial Impact Analysis

- **Author & Risk Owner (Individual Project):** Diana Sabulla (SE-2401)
- **Date:** 24 December 2026
- **Project Cash Budget:** `0 KZT` planned direct expenditure (personal laptop/webcam and open-source software stack).

---

## 1. Cost Rate Methodology and Official Sources (PA2 §4.3(b)–(c))

To satisfy quantitative financial risk estimation without inventing arbitrary numbers, every monetary figure below is derived from two verifiable published sources:

1. **Imputed Student Engineering Hourly Rate (`531.25 KZT/h`):**
   - **Statutory Minimum Monthly Wage (MZP) in Kazakhstan (2026):** `85,000 KZT/month` — *Law of the Republic of Kazakhstan "On the Republican Budget for 2026–2028"* (effective 1 January 2026).
   - **Standard Monthly Working Hours:** `160 h/month` (`40 h/week × 4 weeks`) — *Labour Code of the Republic of Kazakhstan*, Article 68 (standard working time).
   - **Derived Hourly Rate:** `85,000 KZT / 160 h = 531.25 KZT/h`.
   - *Interpretation:* Student labor is unpaid (`0 KZT` direct cash spend); `531.25 KZT/h` represents the minimum statutory opportunity cost of rework hours for risk prioritization.
2. **Contingency Entry-Level USB Webcam Replacement Price (`10,000 KZT`):**
   - **Logitech C270 HD Webcam (720p/30fps):** `USD 19.98` retail listing (Walmart, accessed December 2026), rounded at an indicative `500 KZT/USD` exchange rate to `10,000 KZT`. (First-line mitigation uses a borrowed university/personal webcam at `0 KZT`.)

---

## 2. Complete Risk Register (`R-01` to `R-06`)

*Impact scale:* `1` (Minor) to `5` (Delivery-Critical). *Financial Estimate formula:* `Expected Financial Impact = Probability × Cost Impact`.

| ID | Risk Title | Cause | Consequence | Prob. ($P$) | Impact | Cost Impact Calculation | Expected Financial Impact ($P \times \text{Cost}$) | Owner |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| **R-01** | **Unreliable landmarks under poor lighting, occlusion, or off-axis framing** | Ordinary student/office webcams face backlighting, dim rooms, head/shoulder clipping, or side angles. | False `GOOD POSTURE` or false deviation alerts (`> 10%`), violating `FR-4` and `NFR-4` and eroding user trust. | **0.50** | **4 (High)** | `12 h rework × 531.25 KZT/h = 6,375.00 KZT` | `0.50 × 6,375.00 =` **3,187.50 KZT** (`6.0 h` exp.) | Diana Sabulla |
| **R-02** | **Built-in webcam failure or OS camera/permission incompatibility** | Laptop camera hardware fault, exclusive-access lock by conferencing apps, or Windows/macOS Electron permission differences. | Blocked physical-camera acceptance tests (`T-01`, `T-13`, `T-16`) and failed live demo at MTR or Final Defense. | **0.25** | **4 (High)** | `(4 h debug × 531.25 KZT/h) + 10,000.00 KZT backup webcam = 2,125.00 + 10,000.00 = 12,125.00 KZT` | `0.25 × 12,125.00 =` **3,031.25 KZT** (`1.0 h` exp.) | Diana Sabulla |
| **R-03** | **Individual scope creep or integration overrun exceeding 150 h capacity** | Attempting full diploma backlog (PostgreSQL history, PDF export, foot-arch ML) within a single student's 15 h/week schedule. | Incomplete `Must` requirements at MTR (18 Jan 2027) or Final Defense (22 Feb 2027); skipped tests. | **0.35** | **5 (Critical)** | `16 h overrun × 531.25 KZT/h = 8,500.00 KZT` | `0.35 × 8,500.00 =` **2,975.00 KZT** (`5.6 h` exp.) | Diana Sabulla |
| **R-04** | **Local CPU Web Worker throughput drops below 5 FPS or exceeds 500 ms p95 latency** | MediaPipe Pose Lite float16 CPU inference plus pixel lighting sampling saturates lower-end student laptops during multitasking. | Sluggish feedback violating `NFR-1` (`< 500 ms` latency, `>= 5 FPS`) and degraded usability during 30-min runs. | **0.30** | **4 (High)** | `12 h profiling/optimization × 531.25 KZT/h = 6,375.00 KZT` | `0.30 × 6,375.00 =` **1,912.50 KZT** (`3.6 h` exp.) | Diana Sabulla |
| **R-05** | **EMA filter delay or unsmoothed landmark jitter degrades posture classification** | Trade-off between `250 ms` EMA temporal smoothing latency and raw frame-to-frame MediaPipe jitter (`B0`). | Delayed deviation detection (`> 1.5 s`) or excessive false transitions per minute during evaluation (`FR-5`). | **0.35** | **3 (Medium)** | `8 h tuning & replay × 531.25 KZT/h = 4,250.00 KZT` | `0.35 × 4,250.00 =` **1,487.50 KZT** (`2.8 h` exp.) | Diana Sabulla |
| **R-06** | **Privacy breach, unvalidated upload, or pilot ethics non-compliance** | Accidental live frame upload, missing server-side file bounds, or collecting volunteer data without Kazakhstan Law No. 94-V / AITU DP-AITU-88 consent. | Legal/ethical violation, rejected pilot data, and failure of `FR-7`, `NFR-2`, and `NFR-3`. | **0.15** | **5 (Critical)** | `12 h remediation & ethics rework × 531.25 KZT/h = 6,375.00 KZT` | `0.15 × 6,375.00 =` **956.25 KZT** (`1.8 h` exp.) | Diana Sabulla |
| **Total** | **Aggregate Portfolio Risk Exposure** | — | — | — | — | **43,975.00 KZT** (worst-case simultaneous) | **13,550.00 KZT** (`20.8 h` expected rework) | — |

*(Buffer comparison: The top 3 risks represent `12.6` expected rework hours, fully covered by the `16 h` contingency buffer in Component G. If multiple lower-ranked risks materialize simultaneously beyond `16 h`, stretch targets such as `>= 10 FPS` or secondary UI polish will be descoped before any `Must` safety/privacy requirement.)*

---

## 3. Detailed Response Plans for the Most Serious Risks (PA2 §4.3(d))

PA2 requires detailed response plans (with an explicit **trigger** and **action**) for at least the **2 most serious risks** in an individual project; below are complete plans for the **top 3 risks** plus concise trigger-action controls for `R-04`–`R-06`.

### R-01 — Unreliable Landmarks Under Poor Lighting, Occlusion, or Framing *(Rank #1 — 3,187.50 KZT)*
- **Strategy:** Mitigate (architectural gating + automated negative testing).
- **Trigger:** Any synthetic or live test frame with `visibility < 0.60`, grayscale `brightness < 20` or `> 245`, `contrast < 10`, or missing nose/shoulders retains a green `GOOD POSTURE` state, OR false-alert rate exceeds `10%` during Sprint 4–5 validation.
- **Action:**
  1. Enforce the implemented POST-19 `Frame-Quality Gate` (`apps/client/src/features/quality/frame-quality.ts`) upstream of calibration and EMA smoothing so `UNUSABLE` frames immediately clear `GOOD POSTURE` to `NO_DATA`, reset filter history, and display specific recovery hints.
  2. Maintain Rec. 601 luminance parity between client `lighting-sampler.ts` and FastAPI `app/media/validation.py` via automated unit tests (`25` client + `2` API tests).
  3. Recalibrate experimental thresholds against held-out recordings before freezing Sprint 5 evaluation settings.

### R-02 — Webcam Failure or OS Camera/Permission Incompatibility *(Rank #2 — 3,031.25 KZT)*
- **Strategy:** Transfer / Contingency + Early Verification.
- **Trigger:** Built-in laptop camera fails `navigator.mediaDevices.getUserMedia`, hangs during 10-cycle Start/Stop stress testing, or Electron fails video-only permission on the target Windows host prior to Sprint 4.
- **Action:**
  1. Keep simulated-camera Playwright E2E tests (`apps/client/e2e/`) clearly separated from physical-camera acceptance tests so software regressions are caught independently of hardware.
  2. Arrange a borrowed university/personal USB webcam (`0 KZT`) as first-line backup; if unavailable, procure an entry-level Logitech C270 (`10,000 KZT`) at least 10 days before Final Defense.
  3. Record exact OS, driver, and camera model in the evaluation log; mark untested OS targets (e.g., native macOS) explicitly as deferred/pending rather than claiming support.

### R-03 — Scope Creep or Individual Effort Overrun Beyond 150 h *(Rank #3 — 2,975.00 KZT)*
- **Strategy:** Avoid (MoSCoW boundary enforcement) + Buffer Management.
- **Trigger:** Cumulative actual effort exceeds planned sprint capacity by `> 4 hours` at any two-week checkpoint, OR any Sprint 2–3 `Must` item (`BL-04`–`BL-09`) slips `> 3 days` past its milestone.
- **Action:**
  1. Enforce the Component G scope reduction: `FR-10` (PostgreSQL history), `FR-11` (PDF export/exercises), and `FR-12` (foot-arch screening) remain strictly `Should`/`Could` until all `15` `Must` items pass acceptance.
  2. Allocate up to `16 h` of the built-in sprint reserve (`2 h` in Sprints 1–4, `8 h` in Sprint 5) to resolve `Must` blockers first.
  3. Escalate any residual schedule deficit to supervisor Talapiden Kulash at MTR (18 Jan 2027) to record a formal scope adjustment.

### Concise Trigger-Action Controls for Remaining Risks (`R-04`–`R-06`)
- **R-04 (CPU Latency):** *Trigger:* 60 s 640x480 instrumentation measures `< 5 FPS` or `p95 >= 500 ms`. *Action:* Cap capture scheduler to `<= 10 FPS`, enforce strict 1-frame-in-flight backpressure in `Pose Worker`, downsample the `lighting-sampler.ts` canvas, and close every `ImageBitmap` immediately.
- **R-05 (EMA vs. Jitter):** *Trigger:* Replay comparison shows `> 1.5 s` transition delay or `> 10%` false transitions on stable segments. *Action:* Compare `B0` unsmoothed baseline vs. tuned EMA time constants (`150 ms`, `250 ms`, `400 ms`) on identical timestamped sequences and report both honestly.
- **R-06 (Privacy & Ethics):** *Trigger:* Network trace reveals non-consented image traffic, invalid upload bypass, or missing ethics confirmation prior to volunteer testing. *Action:* Enforce loopback-only API, server-side 10 MiB / 25 MP / magic-byte validation, and restrict pre-approval evaluation to synthetic fixtures and author self-captures until supervisor Talapiden Kulash confirms the AITU DP-AITU-88 ethics route and written Law No. 94-V consent form.
