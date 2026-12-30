# Web Desktop and camera scaffold

POST-15, 12 December 2026. Implementation and proposed handoffs are available for team review. See the [local verification record](verification/POST-15.md). No team approval, physical-camera verification or macOS verification is implied.

For the course baseline, see the [local/API processing boundary](architecture-draft.md#local-and-api-processing-boundary), [supervisor feedback and responses](pa2/README.md#supervisor-feedback-and-response), and [20 December verification](evaluation-plan.md#20-december-2026-regression-check). The [POST-18 update below](#post-18-camera-integration-and-interface) applies the [original UX mockups](ux/README.md) and records the newer camera checks.

## Scope and structure

`apps/client/` contains a shared React/TypeScript interface, a camera service, a MediaPipe adapter and an Electron shell. POST-14 now adds local reference comparison and session integration; POST-16 adds an image-upload scaffold. `apps/api/` exposes health, session and media endpoints with generated OpenAPI documentation. `contracts/` and `fixtures/` contain provisional cross-feature formats. The earlier Python prototype and its tests, configuration and dependencies are in `legacy/python-prototype/`; documents and diagrams retain their paths. See [the preserved-material index](archive/README.md).

```mermaid
flowchart LR
  Web[Browser] --> UI[Shared React UI]
  Desktop[Electron] --> UI
  UI --> Camera[Local camera service]
  Camera --> Preview[Video preview]
  Camera --> Worker[MediaPipe CPU worker]
  Worker --> Overlay[Landmarks and status]
  UI --> Health[FastAPI GET /health]
  Worker --> Analysis[Local calibration and comparison]
  Analysis --> Session[Client session controller]
  Camera --> Session
  Session --> Summary[FastAPI session summaries]
```

## Prerequisites

- Node.js 24 with npm, Git, and [uv](https://docs.astral.sh/uv/getting-started/installation/). The quick start uses Node 24, matching CI. Node 20 is unsupported by the pinned client toolchain.
- Python 3.12, installed through `uv python install 3.12` below; no pre-existing Python environment is required.
- A modern WebAssembly-capable browser; initial automated browser target is Chromium.
- This worker baseline also needs OffscreenCanvas and WebGL image processing. Selecting the CPU inference delegate does not remove all WebGL requirements.
- Internet for initial dependency, model and sample downloads. After asset setup, inference uses only local files.
- A camera is optional for the sample proof of concept. Physical-camera access needs OS/browser permission and an available device.

## API setup

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and check `uv --version` before running the commands below. Windows users can use WinGet or the official PowerShell installer; both are documented in the [repository prerequisites](../README.md#prerequisites). After installation, restart the terminal application; for an integrated terminal, fully exit and reopen VS Code to refresh its inherited PATH. A cloned repository does not install `uv`, and setup does not depend on another developer's `.tools/` directory. From the root of the cloned repository, prepare Python and the API dependencies once:

```text
uv python install 3.12
uv sync --project apps/api --python 3.12 --locked
```

Then start the API in its own terminal, also from the repository root:

```text
uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`uv sync` creates `apps/api/.venv` from `pyproject.toml` and `uv.lock`. It is a generated local environment, not a directory supplied by Git. The [repository quick start](../README.md#run-the-current-application) gives the complete first-time setup and two-terminal launch sequence.

Health: `http://127.0.0.1:8000/health`. OpenAPI UI: `http://127.0.0.1:8000/docs`. The API supports local session create/read/finish and the initial image-assessment scaffold. Authentication and database storage are not implemented. Health is a genuine FastAPI response, not a client mock.

`apps/api/.env.example` documents the allowed-origin setting. The API reads environment variables from the process; it does not automatically load `.env`. For example, set `$env:POSTERYS_ALLOWED_ORIGINS='http://127.0.0.1:5173,posterys://app'` in PowerShell before starting it. Defaults already cover the documented local ports and built Desktop origin.

## Web setup

In another terminal:

```text
cd apps/client
npm ci
npm run setup:assets
npm run dev
```

`npm ci` and `npm run setup:assets` prepare dependencies/assets for a fresh checkout or relevant dependency/asset updates. Later launches can use `node scripts/dev.mjs web` from the repository root. To open a separate Electron window instead, use `node scripts/dev.mjs desktop` with the standalone Web server stopped. Both commands work with the installed Node 24 and client dependencies; neither starts the API.

Open `http://127.0.0.1:5173`. Port 5173 is strict to keep Desktop permissions and local-origin settings predictable. Stop another development server if that port is occupied.

The API URL defaults to `http://127.0.0.1:8000`. To change it, copy `.env.example` to `.env.local`, change `VITE_API_BASE_URL`, and restart Vite. Changing the API host also requires updating the explicit `connect-src` policy in `index.html` and the API CORS origins. Do not put secrets in Vite environment variables; they are public client configuration.

Asset setup copies WASM from the locked MediaPipe package and downloads the versioned Pose Lite model and Google's JPEG fixture (`public/samples/pose.jpg`). Both downloads are checksum-verified. Those generated model/WASM/JPEG assets are ignored by Git and included in `dist/` at build time. The Monitor sample preview uses the user-provided image bundled at `public/samples/reference_pose.webp`; asset setup does not overwrite it. Despite its filename, this is a demonstration input, not the live calibration reference or a scientifically validated posture standard. The Google JPEG remains an input for automated upload checks. If a download checksum changes, review the upstream change before updating its pinned value; do not bypass validation.

## Desktop development and built run

From `apps/client`, with the standalone Vite server stopped:

```text
npm run dev:desktop
```

The launcher starts Vite and Electron together and closes its development server when Electron exits. On macOS, use Quit to end the app; closing its last window follows the usual macOS app lifecycle.

The repository-root shortcut `node scripts/dev.mjs desktop` is equivalent to starting Desktop development from `apps/client`. Install the documented Node version and run first-time setup before using either command.

For the built local application:

```text
npm run build
npm run desktop
```

This uses `posterys://app/index.html`, not the development server. The Desktop shell asks for permission before granting video access and rejects microphone and unrelated requests. OS-level permission is still required. Installers, application signing, tray, notifications and background behavior are outside this first scaffold.

## Demonstration

1. Open Monitor and choose **Try sample image**. The real model should produce 33 landmarks and **Pose detected**. This works without a camera or backend.
2. Choose **Stop**. The overlay and result reset.
3. Choose **Start camera**, allow access, and wait for model initialization. Keep a person visible. The preview is mirrored; drawing uses the same transform.
4. **Pause** stops inference and disables video tracks. The device remains allocated. **Resume camera** continues; **Stop** releases tracks and terminates pose processing.
5. Move out of view; after an assessed frame with no detected person, expect **NO DATA**. Detected landmarks alone never produce a posture score.
6. Navigate to Photo / video while streaming; the camera must be released. Return to Monitor and start again.
7. Deny permission or disconnect the camera; expect an actionable error and usable retry/sample/stop controls.
8. Stop the API and refresh its status badge; camera/sample processing should remain available.
9. With the API running, Start camera should show **Session active** and an ID. Calibrate, then Pause/Resume and confirm the same ID/reference. Stop should show **Session finished**; another Start requires a new reference and gets a new ID. See [POST-14](POST-14/README.md) for offline retry, timing and limits.

## Automated verification

From the repository root:

```text
uv run --directory apps/api pytest
uv run --project apps/api python -m unittest discover -s legacy/python-prototype/tests -v
```

From `apps/client`:

```text
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:desktop
```

The Web E2E command requires `uv` on PATH and starts local Vite and API processes (or reuses running local servers outside CI). Restart an existing API after changing backend code. Tests use a simulated Chromium camera, real local sample inference, session create/finish, offline retry, delayed responses, denied access, missing model assets and a narrow viewport. A stable synthetic worker fixture checks calibration lifecycle independently of detection accuracy. A simulated camera does not establish physical-camera accuracy or actual OS permission behavior.

The Desktop smoke command uses the built app, keeps its window hidden, runs real sample inference and checks renderer isolation settings. To also verify session lifecycle, a consented synchronous image upload and real image/video assessment jobs from the built `posterys://app` origin, start the API and run in PowerShell:

```powershell
$env:POSTERYS_SMOKE_API = '1'
npm run test:desktop
Remove-Item Env:POSTERYS_SMOKE_API
```

The [POST-21 verification guide](POST-21/README.md#acceptance-and-verification) also provides the browser job tests. Real HTTP tests complement the controlled responses used for timing and error cases. Server pose inference is optional; quality-only jobs report missing measurements honestly.

## Known limitations and next handoffs

- Windows is the first target. macOS camera access, native packaging and permission behavior remain pending. Linux CI only verifies browser/API code, not native Desktop compatibility.
- This is a single-person Pose Lite CPU baseline. The 12 fps cap is scheduling configuration, not a measured performance guarantee. Formal latency, accuracy, quality/coverage and device evaluation remain pending.
- Camera permission prompts cannot be cancelled by JavaScript. Stop prevents subsequent capture and releases any stream delivered late, but the browser/OS may keep its prompt open.
- Worker/model failures are shown without crashing. A functioning camera preview may remain active after inference failure until the user stops it.
- There is no recording, live-frame upload, login or durable session storage. POST-19 quality gating is implemented with experimental visibility/framing/lighting/position thresholds; formal accuracy and platform evaluation remain pending. POST-22 job results include server-side measurements when the optional pose runtime/model and frame quality permit them; otherwise values are unavailable. Pending client summaries are lost on reload/exit; page-exit delivery is best effort.
- Almat provides camera events and the inference adapter; Zhanel owns calibration/analysis and session APIs; Diana coordinates media/quality contracts. The shared client now connects these layers for live sessions. Review shared fields and fixtures with the owners; the draft contracts do not imply team approval.
- Existing diagrams describe the broader proposal and are preserved. The ADR and this document describe the implemented slice.

Asset sources and runtime behavior: [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web), [official sample image](https://storage.googleapis.com/mediapipe-assets/pose.jpg), [Pose Lite model revision 1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task), [Electron permissions](https://www.electronjs.org/docs/latest/api/session#sessetpermissionrequesthandlerhandler), [Vite prerequisites](https://vite.dev/guide/). MediaPipe package license/NOTICE remain in the installed package; downloaded assets are fetched from Google during setup rather than relicensed by this repository.

## POST-18 camera integration and interface

23 December 2026. Almat's camera integration and the requested app-wide visual update are implemented locally. The shared interface follows the five existing mockups; their source images and all existing diagrams are unchanged. This update reuses the current calibration, analysis and session APIs without adding new backend routes or changing shared wire formats. POST-17 analysis refinements and POST-19 quality gates remain their owners' work.

26 December follow-up: POST-17 and POST-19 are now integrated in `main`. The live flow includes EMA filtering, sensitivity controls and session-settings GET/PUT routes, plus structured quality warnings and blocking/recovery behaviour. See [POST-17](POST-17/README.md), [POST-19](POST-19/README.md) and the [MTR technical verification](mtr/README.md#automated-verification). The dated POST-18 record below describes that increment, not the later contributors' work.

### Camera behaviour and handoff

- Monitor lists video inputs where the runtime supports enumeration. Labels may become available only after permission. When enumeration is unsupported or fails, default-camera capture remains available. Refresh retries the list.
- An explicit selection requests that exact device. Stop before selecting another camera; the next Start creates a new session and requires calibration. No alternative device is opened automatically when the selected camera disappears. Device identifiers stay in client memory and are not sent to the API.
- Permission denial, no device, a busy camera, ended tracks and a removed active device produce recoverable messages. Stop also releases a stream granted after cancellation or navigation. A temporary track mute clears feedback, retains the session/reference and waits for unmute; Restart explicitly creates a new session.
- Camera frames enter the existing worker as unmirrored `ImageBitmap` objects with monotonic `performance.now()` timestamps and `source: camera`, `view: front`. Only one inference is in flight, with a scheduling cap of 12 fps. The worker closes transferred bitmaps and returns a `PoseFrame` with original image dimensions, 33 landmarks or `no_pose`, and model identity. See the [coordinate and lifecycle contract](../contracts/README.md#pose-adapter-input-and-output).
- Camera results older than 1,000 ms are cleared. After runtime initialization, five seconds without video-time progress produces an error and stops the worker; the camera remains stoppable. Slow inference alone is not treated as a disconnected camera. Session counters record intervals without valid fresh observations as unknown.
- Preview and overlay share the same contain/mirror transform. `GOOD POSTURE` appears only for fresh `WITHIN_REFERENCE` output after calibration, with "Within the reference range". Measurements show signed changes from the reference, including wrapped shoulder-angle differences; missing data displays a dash. Existing CV thresholds are unchanged.

### Screens and implementation

| Area                      | Implementation                                                           | Current behaviour                                                                                                                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared shell              | `src/App.tsx`, `src/styles.css`                                          | Monitor, Photo / video, Results, Sessions and Settings; responsive cards and controls, keyboard focus, consistent navigation. The obsolete landing page is removed; `#home` still opens Monitor.                                                                                                   |
| Monitor                   | `src/pages/CameraPage.tsx`, `src/features/camera/`, `src/features/pose/` | Device selection, permission and stream lifecycle, camera-to-worker processing, reference/status/measurement cards and session synchronization.                                                                                                                                                    |
| Photo / video and Results | `src/pages/AssessmentPage.tsx`, `ResultsPage.tsx`, `src/features/media/` | JPEG/PNG selection or drop, local landmarks, 10 MiB/25 MP/decode checks, explicit consent and actual API quality results. Successful submission opens Results. Completed results survive navigation in memory; file/view/consent changes invalidate them and leaving a pending request cancels it. |
| Sessions and Settings     | `src/pages/HistoryPage.tsx`, `SettingsPage.tsx`                          | Actual latest in-memory session counters; layouts for planned background/reminder/history features. Unimplemented controls are disabled and explained.                                                                                                                                             |

Paths in this table are relative to `apps/client/`. MP4, full-body live assessment, server posture measurements, durable history, PDF, notifications and background capture are not implemented by this change. No sample measurement, saved-session record or notification is presented as a real result.

### Verification and manual acceptance

Local Windows verification on 23 December: **72 client unit tests, 19 Chromium browser tests, 9 API tests and 12 legacy prototype tests passed**. TypeScript, production build and pinned-asset checks passed. The built Electron smoke test produced 33 landmarks using the real local model, created/finished a session and submitted a consented sample image through `posterys://app`; sandbox, context isolation and disabled Node integration were checked. Browser tests additionally cover selection, removal, temporary mute, stalled frames, reference retention/reset, pending-upload cancellation and invalid images. Desktop-width and 390 px screen captures were checked for layout, navigation and horizontal overflow.

Automated camera inputs and device events are simulated. Physical-device selection, OS permission prompts and real unplug/reconnect behaviour still need the following walkthrough on the target Windows machine; macOS remains unverified.

1. Start the API and client using the commands above. On Monitor, select a camera if listed, Start and permit access. Confirm preview and landmarks; names can appear after permission.
2. Keep face and both shoulders visible, Calibrate for at least three seconds and confirm a reference appears. Move and check the status and relative measurements. Lost or interrupted input must clear the green status.
3. Pause and Resume: retain session ID/reference. Stop: release camera and finish the session. Select another device, Start: new session/reference. Deny access or unplug the active device: clear message, no automatic switch, usable retry after reconnect.
4. Visit Photo / video while streaming: capture ends. Choose JPEG/PNG, consent, Analyze image; Results shows actual quality and unavailable posture values. Reopen Results through navigation; the completed result remains. Change file during a pending request: no stale result.
5. Check Results → Sessions and Settings, including a narrow window. Planned controls stay disabled. Repeat the live flow in the separate Electron window using `node scripts/dev.mjs desktop` from the repository root, with the standalone Web server stopped.

Enumeration and permission references: [MDN enumerateDevices](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/enumerateDevices), [devicechange](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/devicechange_event), [deviceId constraints](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/deviceId).
