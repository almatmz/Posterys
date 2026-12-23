# Posterys — Verification and Evaluation Plan

**Version:** 0.3
**Date:** 20 December 2026 (updated from the 19 October baseline)
**Status:** Evaluation protocol retained; current Web/Desktop PoC recorded in section 11

## 1. Purpose and evaluation stages

Evaluate whether Posterys implements its requirements and provides understandable preliminary feedback about selected visible posture changes.

### First pre-defence (historical stage)

- Provide this evaluation plan.
- Retain the existing automated tests and their actual results.
- Check the current local webcam prototype.
- Collect real demonstration screenshots.
- Record limitations and unresolved defects.

### Later implementation

- Execute a labelled-data benchmark.
- Compare the current algorithm with a baseline.
- Measure performance.
- Validate web, background, full-body and remote-history features when implemented.

The earlier Python prototype and current seated analyser compare selected 2D head/shoulder measurements with a user-selected reference. GOOD POSTURE means within experimental reference thresholds. This evaluation does not establish a healthy reference, a diagnosis, direct muscle tension or clinical benefit.

Related materials:

- [Requirements](requirements.md)
- [Prototype](../legacy/python-prototype/src/prototype.py)
- [Automated tests](../legacy/python-prototype/tests/test_prototype.py)

## 2. Test conditions

For each executed test, record:

- Test ID, date and tester.
- Source revision or dated source snapshot.
- Operating system and version.
- CPU, CPU architecture and RAM.
- Camera model and actual resolution.
- Node/Python, browser/Electron and dependency versions; detector/model/WASM versions or hashes.
- Camera placement, approximate distance and lighting.
- Visible body area.
- Reference procedure and thresholds.
- Expected result, actual result and evidence.

Use a fixed frontal camera with the face and both shoulders visible. Establish a new reference after moving the camera.

Keep conditions identical when comparing algorithms. Record Windows and macOS results separately.

## 3. Legacy automated tests

The October team-supplied Windows output reported **9 tests passed**. The current legacy suite has **12 passing cases** in the 17 December run; see section 11 for the separate client/API/browser results.

These tests use synthetic landmarks and timestamps. They do not access a real camera or exercise native GUI controls.

Covered behaviour:

- Measurement behaviour under scale and translation.
- Image aspect-ratio handling.
- Missing and low-visibility landmarks.
- Invalid coordinates and insufficient shoulder span.
- Reference timing.
- Deviation and return transitions.
- Loss of tracking.
- Unstable reference setup and observation gaps.
- Shoulder-angle wrapping.

### Windows command

Run from the project root:

    uv run --project apps/api python -m unittest discover -s legacy/python-prototype/tests -v

### macOS command

Run from the project root:

    uv run --project apps/api python -m unittest discover -s legacy/python-prototype/tests -v

The macOS command is an instruction, not evidence of an executed macOS test.

These tests partially support FR-02–FR-04. They do not establish camera accuracy, complete product acceptance or cross-platform compatibility.

## 4. Manual checks for the earlier Python prototype

Every case remains pending until its actual outcome is recorded.

| ID   | Procedure                                                                                                        | Expected result                                                                                                                                                                          | Requirement                   |
| ---- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| M-01 | Launch with camera access and hold the chosen reference position.                                                | Setup continues until at least 3 seconds and 15 stable valid observations are obtained; then GOOD POSTURE appears.                                                                       | FR-01–FR-04, partial          |
| M-02 | After setup, change shoulder tilt, horizontal head position and vertical head position separately; then return.  | Changes exceeding documented thresholds produce BAD POSTURE with an explanation. Returning restores GOOD POSTURE after smoothing settles. Record missed or unstable transitions.         | FR-03, FR-04                  |
| M-03 | Leave the frame or obstruct required landmarks, then restore visibility.                                         | Rejected observations produce NO DATA instead of stale green feedback. Analysis resumes when observations become valid. Record cases where the model incorrectly accepts an obstruction. | FR-04, NFR-03                 |
| M-04 | Move during initial setup or interrupt tracking, then hold still.                                                | Movements exceeding stability limits or invalid observations interrupt setup. A reference is established only after a new stable interval satisfies both requirements.                   | FR-02                         |
| M-05 | In separate runs, exit using EXIT, Q, Esc and the window close control.                                          | Every supported exit ends the process and releases camera access. Check the proposed 2-second release target.                                                                            | FR-01, NFR-06, partial        |
| M-06 | Launch with camera access genuinely unavailable or denied.                                                       | CAMERA UNAVAILABLE appears when capture fails; exit remains usable. A busy-camera case applies only when the OS prevents shared capture.                                                 | FR-01, FR-04, NFR-03, partial |
| M-07 | After installing dependencies and required model assets, disable networking and repeat setup, feedback and exit. | Local monitoring still works. Availability is recorded separately from network/storage inspection.                                                                                       | NFR-04, partial               |
| M-08 | Run local monitoring for 30 minutes, including tracking loss and recovery.                                       | No uncaught crash or persistent stale assessment. Exit remains usable. Record resource use and capture stalls.                                                                           | NFR-03, partial               |

These are legacy Python procedures. That prototype starts capture on launch and renews reference by restarting. The current client has explicit Start/Pause/Resume/Stop and recalibration; use AT-01–AT-05/10 in the [current acceptance catalogue](requirements.md#8-acceptance-test-traceability). Full physical-camera acceptance remains pending.

## 5. Planned labelled-data pilot

### Pre-pilot data and ethics check

Before conducting a volunteer pilot, the team will confirm the applicable AITU ethics procedure and obtain informed consent. The reviewed AITU Regulations DP-AITU-88, rev. 2 (2021), clauses 23, 26, 40 and appendix describe committee review/exemption and application materials; see [SRS sources and applicability](requirements.md#domestic-applicability-and-pilot-preparation). This remains a future pilot condition, not a committee application or consent-collection task for PA2. Current PoC evidence uses synthetic fixtures and the public sample; no participant study or committee clearance is claimed.

The [team plan](project-plan.md#8-ten-week-project-plan) places protocol/settings freeze and deeper native checks in W8, the conditional volunteer pilot and independent labels in W9, and final analysis/reproduction in W10. Each member has weekly work; these are planned activities, not new claimed results.

### Pilot design

Proposed exploratory dataset:

- 3 consenting adult volunteers.
- 2 lighting conditions.
- 5 scenarios.
- 2 repetitions.
- 10 seconds per segment, excluding reference setup.

Total: 60 proposed segments.

Scenarios:

1. Reference-like position.
2. Shoulder tilt.
3. Horizontal head shift.
4. Vertical head shift.
5. Unavailable view or obstructed required body parts.

After reference setup, each segment contains:

- 2 seconds near reference.
- 5 seconds in the selected scenario.
- 3 seconds returning near reference.

The reference-only scenario remains near reference throughout. Annotators record actual transition times.

Keep camera geometry fixed within each comparison. Do not require participants to hold uncomfortable positions.

This is a feasibility pilot, not a representative population study. Report the actual participant and segment counts.

The current application does not export the proposed benchmark recordings/logs. Separately consented recordings and a benchmark capture/logging process are planned work.

### Independent annotation

Two team members independently label predetermined evaluation times:

- **REFERENCE:** visibly close to the established reference.
- **DEVIATION:** visible change in a supported head/shoulder relationship.
- **UNKNOWN:** required body parts are absent, obstructed or not assessable.

Annotators must not see model predictions or calculate labels from the tested thresholds.

Resolve disagreements and record their count before scoring. Flag ambiguous samples and decide how to handle them before inspecting predictions.

Labels describe visible reference-relative changes, not medical conditions.

### Development and evaluation separation

For the three-person pilot:

- Use one participant for development and tuning.
- Keep two participants for held-out evaluation.
- Assign these groups before tuning.
- Freeze thresholds before the held-out run.
- Disclose any later tuning.

Do not randomly distribute neighbouring frames between development and evaluation.

Use one predetermined sample per second for classification scores. Use full timestamped predictions for transition measurements.

Report counts by participant and segment. Adjacent samples are not independent participants.

A smaller single-person study must be described as an exploratory session-based check rather than evaluation on unseen users.

## 6. Baseline comparison and quality metrics

### Compared methods

**B0 — Unsmoothed baseline**

Same pose landmarks, quality checks, reference procedure, measurements and thresholds, but classify each valid observation without temporal smoothing.

**P1 — Planned filtering candidate**

The current TypeScript analyser is the unsmoothed B0 baseline. P1 will add a temporal filter to that same pipeline. The earlier Python smoothing is not assumed to be implemented in TypeScript; use identical detector output, quality rules, geometry and reference settings for the comparison.

Replay identical timestamped observations into both methods. Reset and calibrate both identically.

This comparison evaluates smoothing's effect on false transitions and response delay. It does not compare pose-estimation models or independently establish the benefit of calibration.

The baseline harness and comparison remain unimplemented.

### Metrics

| Metric                                 | Definition                                                                                                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Three-state confusion matrix           | Compare REFERENCE/DEVIATION/UNKNOWN labels with WITHIN_REFERENCE/DEVIATION/NO_DATA predictions after setup.                                                       |
| Deviation precision                    | TP / (TP + FP): correctly detected deviations divided by all DEVIATION predictions. False DEVIATION predictions on UNKNOWN inputs count as false positives.       |
| Deviation recall                       | TP / (TP + FN): detected deviations divided by all labelled deviations. NO_DATA on a labelled deviation counts as a miss.                                         |
| Deviation F1                           | 2 × precision × recall / (precision + recall). Report undefined results as N/A with counts.                                                                       |
| Valid-input coverage                   | Proportion of REFERENCE/DEVIATION-labelled observations receiving a WITHIN_REFERENCE/DEVIATION assessment.                                                        |
| Incorrect assessment of UNKNOWN inputs | Proportion of UNKNOWN-labelled observations receiving WITHIN_REFERENCE or DEVIATION instead of NO_DATA.                                                           |
| Transition delay                       | Time from an annotated visible change until the matching state remains for 1 second. Report detection and return delays separately, including missed transitions. |
| False transitions                      | Incorrect transitions per minute during labelled stable-reference segments.                                                                                       |

Report results for B0 and P1 per participant and overall, including denominators and failure examples.

Do not claim that P1 performs better unless the measurements support that conclusion.

Classification scores have not yet been measured. Acceptance targets require pilot evidence and must be fixed before the subsequent held-out acceptance evaluation.

## 7. Performance evaluation

### Seated foreground monitoring

Use documented reference hardware and a 640×480 input.

Exclude model loading and reference setup. Measure a 60-second steady-state interval.

Candidate targets from NFR-02:

- At least 5 processed observations per second.
- p95 application processing/presentation-submission latency of no more than 500 ms.

Timestamp immediately after frame receipt and when submitting the updated preview to the GUI.

This is an application-side proxy for rendered feedback. It excludes camera exposure, OS buffering and physical display latency.

Record:

- Processed observations.
- Failed camera reads.
- Invalid observations.
- Measurable dropped frames.
- CPU and RAM usage.
- Runtime and model versions.

Report unavailable measurements explicitly. Measure the 30-minute stability scenario separately.

Performance instrumentation remains planned work; no measured performance results are currently claimed.

## 8. Later product verification

The table retains the broader product checks. Course scope selects JPEG/PNG, active-desktop reminders, ephemeral sessions and Windows; hidden/tray, full-body live/video, accounts/history/PDF and native macOS remain deferred.

| Area                             | Planned verification                                                                                                                                                                                                                                                                                                                           | Requirements                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Desktop background and reminders | Test hidden-window operation, sampling, pause/stop, notifications, mute, invalid tracking and repeat suppression on Windows/macOS. Use N=1 s, T=10 s and C=60 s as a test fixture.                                                                                                                                                             | FR-05, FR-06; NFR-01, NFR-03, NFR-06 |
| Full-body live and upload        | Test local full-body live separately from explicit server media submission; check stop, unavailable measurements, explanations and supported media. Include oversized, boundary, corrupted and unsupported inputs. Fix limits, codecs and processing-time budgets before acceptance. Record resolution, duration, network and server hardware. | FR-07–FR-09; NFR-01, NFR-03, NFR-05  |
| Accounts and privacy             | Use unauthenticated requests and two accounts to verify ownership checks. Inspect consent changes, network traffic, stored records, temporary files and cleanup. Check HTTPS, credential handling and server-side limits.                                                                                                                      | FR-10, FR-14, FR-15; NFR-04, NFR-05  |
| History, statistics and PDF      | Verify consistent values, timestamps, timezone, measurement definitions and pipeline version. A fixture with 8 minutes reference, 2 deviation and 3 unknown must report 20% deviation over 10 valid minutes, with unknown time separate. Check image-use consent.                                                                              | FR-11, FR-13; NFR-08                 |
| Recommendations and usability    | Review information sources and applicability. Ask pilot users to identify the state, stop monitoring and explain a warning. Record task completion, assistance and errors. Check keyboard/mouse controls and text/colour feedback.                                                                                                             | FR-09, FR-12; NFR-06                 |
| Platforms and reproducibility    | Check fresh installation and documented scenarios on every advertised Windows/macOS architecture and browser version. Identify untested combinations explicitly.                                                                                                                                                                               | NFR-01, NFR-07                       |

## 9. Evidence and result records

For each executed test, complete:

| Field                                | Entry           |
| ------------------------------------ | --------------- |
| Run/test ID, date and tester         | To be completed |
| Source snapshot and environment      | To be completed |
| Requirement and procedure            | To be completed |
| Expected result                      | To be completed |
| Actual result and measurements       | Not measured    |
| Status                               | Not run         |
| Evidence and defect/retest reference | To be completed |

Available statuses:

- Pass.
- Fail.
- Blocked.
- Not run.

Explain any not-applicable case.

Capture real GOOD POSTURE, BAD POSTURE and NO DATA demonstrations. Use the tester's own image or obtain permission. Public evidence should remove identifying details while preserving the actual displayed result.

Benchmark recordings must follow the agreed consent and retention conditions.

## 10. Current evidence summary

- The October supplied Windows output reported nine synthetic core tests; section 11 records the current 95-case local run.
- The user reported successful local prototype operation on Windows.
- Individual manual cases still require recorded results.
- Native macOS execution remains pending.
- Labelled-data scores, baseline comparison, latency and endurance measurements remain pending.
- Future product features have not completed acceptance testing.

Next prioritise timed physical-camera/native checks, image measurement integration, reminders and the held-out pilot; do not copy sample inference into those result fields.

Record macOS results if a target machine is available. Otherwise, retain its pending status and assign the validation task.

This plan alone does not establish measured accuracy, cross-platform compatibility or clinical effectiveness.

## 11. Current Web/Desktop proof of concept

17 December 2026; source baseline `210ae32` plus local PA2 documentation changes. The risky assumption was local MediaPipe execution in both Chromium and Electron's secure renderer. Real inference on the public sample returned 33 landmarks in each. Camera lifecycle tests used simulated input; session/image checks used the actual local API. This demonstrates runtime feasibility, not physical-camera acceptance, measured latency or completed image posture assessment.

| Item             | Actual verification environment                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| Platform         | Windows x64, OS release 10.0.26300                                                                                 |
| Hardware         | AMD Ryzen 7 7435HS, 24 GiB RAM; not a benchmark result                                                             |
| Node / Python    | Node 24.24.0; CPython 3.12.14 in an isolated uv environment                                                        |
| Client / browser | React 19.3.1, Vite 8.4.2, Electron 45.7.0; Playwright 1.66.0; Chromium 160.0.8195.19 for the captured Web sample   |
| CV               | Tasks Vision 1.4.0, Pose Lite float16 revision 1, CPU inference delegate; WebGL image processing is still required |
| Model SHA-256    | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`                                                 |
| Sample SHA-256   | `c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b`                                                 |

| Check                                | Actual result and evidence                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client unit/contract/lifecycle tests | **61 passed**, 8 test files; `npm test`                                                                                                                                              |
| API tests                            | **9 passed**; health/CORS/error and process-memory session cases                                                                                                                     |
| Legacy synthetic/configuration tests | **12 passed**; legacy GUI/runtime not exercised                                                                                                                                      |
| TypeScript and production build      | **Passed**; local model/sample checksums matched; Vite build completed                                                                                                               |
| Chromium browser scenarios           | **13 passed**; real local sample/API, simulated camera, session/calibration isolation, upload validation/consent/cancellation/timeout                                                |
| Real Web sample inference            | **33 landmarks**; captured page requests were localhost GET only, with zero non-GET requests                                                                                         |
| Built Electron/API smoke             | **Passed**; 33 sample landmarks, sandbox=true, contextIsolation=true, nodeIntegration=false, video permission stub and microphone denial; actual session and image API checks passed |
| OpenAPI export                       | **5 implemented paths** exported from the actual FastAPI application to [contracts/openapi.json](../contracts/openapi.json)                                                          |

Total automated test cases: **95**, plus build, sample capture and built-desktop smoke checks. Existing test code is reused; documentation work does not turn unimplemented acceptance cases into passing features.

Actual application captures: [Web sample landmarks](pa2/evidence/web-sample-landmarks.png) and [built Electron image/API result](pa2/evidence/desktop-image-result.png). The latter correctly displays NO_DATA/NOT_EVALUATED. These are sample-based screenshots, not pilot or real-camera evidence.

### Reproduce the checks

Follow [Web/Desktop setup](web-desktop-scaffold.md), locked installs and `npm run setup:assets`. From `apps/client/`:

```text
npm test
npm run build
npm run test:e2e
```

From the root:

```text
uv run --project apps/api pytest
uv run --project apps/api python -m unittest discover -s legacy/python-prototype/tests -v
```

For Windows E2E, prestart the documented API and Web terminals; with CI unset Playwright reuses them. The normal prestarted-server run finished with 13 passing cases. A CI-mode attempt passed assertions but needed manual server cleanup on this host; hosted CI uses Linux. Stop the development terminals after testing.

For the built desktop/API smoke, keep the API running and build first, then from `apps/client/` in PowerShell:

```powershell
$env:POSTERYS_SMOKE_API = '1'
npm run test:desktop
Remove-Item Env:POSTERYS_SMOKE_API
```

This run used an isolated Python 3.12.14 environment with the committed API dependencies. Reproduce the setup using the [shared installation instructions](../README.md#first-time-setup); virtual environments are generated locally rather than copied between machines. No lockfile/runtime changes were made.

The run emitted Starlette/httpx deprecation and pytest cache-permission warnings; assertions passed. Pending acceptance remains visible in [AT-01–AT-18](requirements.md#8-acceptance-test-traceability): physical camera/OS notifications, independent clean setup, offline/storage inspection, performance/endurance, held-out evaluation and connected image visibility/measurements. No numerical accuracy or clinical benefit has been measured.

Repository relocation note, 24 December 2026: the prototype now lives in `legacy/python-prototype/`. Reproduction commands above use its current path; dated command/results records below retain the paths used during those runs.

### 20 December 2026 regression check

Source: `210ae32e66e1c60459cf2a92a31fc51f47d3ebe8` plus the local PA2 documentation changes. Application, test, configuration, CI and lockfile content was unchanged during this verification. The environment and pinned model/sample hashes above remain the baseline; the original evidence screenshots are retained from 17 December.

| Check and command                                                                            | Observed result                                                                                                                        |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Client: `npm test`                                                                           | 61 passed in 8 files.                                                                                                                  |
| API: `python -m pytest -p no:cacheprovider` in the locked API environment                    | 9 passed; one upstream Starlette/httpx deprecation warning.                                                                            |
| Legacy: `python -m unittest discover -s tests -v` from the root                              | 12 passed; synthetic/configuration checks only.                                                                                        |
| Client: `npm run build`                                                                      | TypeScript, asset hashes and production build passed.                                                                                  |
| Browser: `npm run test:e2e`, using prestarted local API/Web servers                          | 13 passed; reported test time 22.8 seconds. Camera input was simulated.                                                                |
| Separate real local sample inference                                                         | Chromium 160.0.8195.19; 33 landmarks; all observed requests local and zero non-GET requests.                                           |
| Built Desktop: `POSTERYS_SMOKE_API=1` with `npm run test:desktop` on the native Windows host | Passed: 33 landmarks, real session/image API checks, sandbox=true, contextIsolation=true, nodeIntegration=false and microphone denied. |
| FastAPI OpenAPI versus repository snapshot                                                   | Exact match for the 5 implemented paths in `contracts/openapi.json`.                                                                   |
| Documentation and diagrams                                                                   | Local links/anchors and table columns checked; all 8 PlantUML sources passed syntax checks; source/PNG pairs retained.                 |

Total automated test cases again **95**, plus build, sample, Desktop and documentation checks. The first Desktop attempt inside the restricted Codex Windows environment timed out because Electron reported an AppContainer access restriction on its runtime directory. Repeating the same smoke command on the native host passed with Electron's sandbox still enabled; no source or file-ACL changes were made. The native smoke does not replace physical-camera or OS-notification acceptance. Only test-owned servers/processes were stopped after verification.

The reviewed documentation and verification evidence form the repository submission snapshot identified by `pa2`. Participant consent/ethics confirmation and the remaining MVP acceptance measurements keep their planned status. The personal Word report is a separate deliverable based on this snapshot.
