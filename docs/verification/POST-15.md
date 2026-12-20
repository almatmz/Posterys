# POST-15 verification record

Historical increment record. Fresh PA2 checks and current test counts are documented in [the PoC record](../evaluation-plan.md#11-current-webdesktop-proof-of-concept); pending items below describe the 12 December snapshot.

Date: 12 December 2026. Environment: Windows x64, Node.js 24.24.0, MediaPipe Tasks Vision 1.4.0, Pose Lite float16 model revision 1, Electron 45.7.0. API tests ran with Python 3.12.10 in the separate API environment.

## Completed local checks

| Check | Actual outcome |
| --- | --- |
| TypeScript check and production build | Passed; local model and sample checksums verified |
| Client unit and contract tests | 11 passed |
| FastAPI health, errors and CORS tests | 5 passed |
| Existing Python core and configuration tests | 12 passed; legacy GUI/runtime dependencies were not exercised |
| Chromium Web E2E | 4 passed |
| Real sample inference in browser | 33 landmarks; local requests only; no POST or remote CDN request |
| Simulated Web camera | Start, pause, resume, NO DATA and release on navigation passed |
| Failure paths | Simulated denied access and missing model remain recoverable |
| Narrow viewport | 390 px wide; controls visible, no horizontal page overflow |
| Root development launcher | Existing system Node 20.16 successfully selects the prepared local Node 24 and starts Vite |
| Visible Desktop development window | User confirmed that the normal `node scripts/dev.mjs desktop` command opened a separate window after disabling `windowsHide` for Electron; closing the window ended the launcher |
| Built Electron smoke | `posterys://app/index.html#camera` loads and detects 33 sample landmarks |
| Electron permission path | Simulated camera allowed through the app permission dialog, pause/resume works, microphone request rejected |
| Electron isolation | sandbox true, contextIsolation true, nodeIntegration false |

The Desktop permission dialog is answered by a test stub and the camera is Chromium's simulated device. These checks do not constitute a real OS camera permission test. API tests emit an upstream Starlette warning about the `httpx` TestClient transport; assertions pass.

## Pending acceptance

- Physical-camera permission grant/denial, disconnect and repeated start/stop on the team's Windows device.
- Native macOS installation, permissions, camera behavior and eventual packaging.
- Browser/device coverage beyond the tested Chromium environment.
- Formal latency, sustained runtime and CV accuracy/quality evaluation.
- Team review of draft contracts and integration ownership.
- Clean setup on another machine, hosted GitHub Actions execution, PR review and smoke test on main.

This is local scaffold verification, not evidence of completed posture calibration, a clinical benchmark, deployed preview, or team approval. See [setup and run instructions](../web-desktop-scaffold.md) and [contract review checklist](../../contracts/README.md).
