# Web Desktop and camera scaffold

POST-15, 12 December 2026. Implementation and proposed handoffs are available for team review. See the [local verification record](verification/POST-15.md). No team approval, physical-camera verification or macOS verification is implied.

## Scope and structure

`apps/client/` contains a shared React/TypeScript interface, a camera service, a MediaPipe adapter and an Electron shell. `apps/api/` exposes health and generated OpenAPI documentation. `contracts/` and `fixtures/` contain provisional cross-feature formats. The earlier Python prototype, tests, documents and diagrams remain at their original paths; see [the preserved-material index](archive/README.md).

```mermaid
flowchart LR
  Web[Browser] --> UI[Shared React UI]
  Desktop[Electron] --> UI
  UI --> Camera[Local camera service]
  Camera --> Preview[Video preview]
  Camera --> Worker[MediaPipe CPU worker]
  Worker --> Overlay[Landmarks and status]
  UI --> Health[FastAPI GET /health]
  Worker -. draft poseFrame .-> Analysis[POST-14 analysis handoff]
```

## Prerequisites

- Node.js 24 LTS recommended; minimum 22.12. Node 20.16 in an older local installation is insufficient for the pinned toolchain. Install a supported Node separately; the repo does not change system Node or PATH.
- npm (included with Node), Git, Python 3.12, and [uv](https://docs.astral.sh/uv/getting-started/installation/).
- A modern WebAssembly-capable browser; initial automated browser target is Chromium.
- This worker baseline also needs OffscreenCanvas and WebGL image processing. Selecting the CPU inference delegate does not remove all WebGL requirements.
- Internet for initial dependency, model and sample downloads. After asset setup, inference uses only local files.
- A camera is optional for the sample proof of concept. Physical-camera access needs OS/browser permission and an available device.

## API setup

From the repository root:

```text
uv sync --project apps/api --python 3.12 --locked
uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Health: `http://127.0.0.1:8000/health`. OpenAPI UI: `http://127.0.0.1:8000/docs`. Session/auth/database routes are not implemented. Health is a genuine FastAPI response, not a client mock.

`apps/api/.env.example` documents the allowed-origin setting. The API reads environment variables from the process; it does not automatically load `.env`. For example, set `$env:POSTERYS_ALLOWED_ORIGINS='http://127.0.0.1:5173,posterys://app'` in PowerShell before starting it. Defaults already cover the documented local ports and built Desktop origin.

## Web setup

In another terminal:

```text
cd apps/client
npm ci
npm run setup:assets
npm run dev
```

Open `http://127.0.0.1:5173`. Port 5173 is strict to keep Desktop permissions and local-origin settings predictable. Stop another development server if that port is occupied.

The API URL defaults to `http://127.0.0.1:8000`. To change it, copy `.env.example` to `.env.local`, change `VITE_API_BASE_URL`, and restart Vite. Changing the API host also requires updating the explicit `connect-src` policy in `index.html` and the API CORS origins. Do not put secrets in Vite environment variables; they are public client configuration.

Asset setup copies WASM from the locked MediaPipe package and downloads the versioned Pose Lite model and Google's sample image. Both downloads are checksum-verified. Generated model/WASM/sample assets are ignored by Git and included in `dist/` at build time. If a checksum changes, review the upstream change before updating its pinned value; do not bypass validation.

## Desktop development and built run

From `apps/client`, with the standalone Vite server stopped:

```text
npm run dev:desktop
```

The launcher starts Vite and Electron together and closes its development server when Electron exits. On macOS, use Quit to end the app; closing its last window follows the usual macOS app lifecycle.

The repository-root shortcut `node scripts/dev.mjs desktop` (or `web`) can use an already prepared portable Node 24 under `.tools/` when the system Node is older. It never downloads a runtime or changes persistent PATH. Teammates should install Node 24 and use the standard npm setup above.

For the built local application:

```text
npm run build
npm run desktop
```

This uses `posterys://app/index.html`, not the development server. The Desktop shell asks for permission before granting video access and rejects microphone and unrelated requests. OS-level permission is still required. Installers, application signing, tray, notifications and background behavior are outside this first scaffold.

## Demonstration

1. Open Camera lab and choose **Try sample image**. The real model should produce 33 landmarks and **Pose detected**. This works without a camera or backend.
2. Choose **Stop**. The overlay and result reset.
3. Choose **Start camera**, allow access, and wait for model initialization. Keep a person visible. The preview is mirrored; drawing uses the same transform.
4. **Pause** stops inference and disables video tracks. The device remains allocated. **Resume camera** continues; **Stop** releases tracks and terminates pose processing.
5. Move out of view; after an assessed frame with no detected person, expect **NO DATA**. Detected landmarks alone never produce a posture score.
6. Navigate to Overview while streaming; the camera must be released. Return and start again.
7. Deny permission or disconnect the camera; expect an actionable error and usable retry/sample/stop controls.
8. Stop the API and refresh its status badge; camera/sample processing should remain available.

## Automated verification

From the repository root:

```text
uv run --directory apps/api pytest
uv run --project apps/api python -m unittest discover -s tests -v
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

The Web E2E command requires `uv` on PATH and starts local Vite and API processes. Tests use a simulated Chromium camera, real local sample inference, API health, denied access, missing model assets and a narrow viewport. A simulated camera does not establish physical-camera accuracy or actual OS permission behavior. The Desktop smoke command uses the built app, keeps its window hidden, runs real sample inference and checks renderer isolation settings.

## Known limitations and next handoffs

- Windows is the first target. macOS camera access, native packaging and permission behavior remain pending. Linux CI only verifies browser/API code, not native Desktop compatibility.
- This is a single-person Pose Lite CPU baseline. The 12 fps cap is scheduling configuration, not a measured performance guarantee. Formal latency, accuracy, quality/coverage and device evaluation remain pending.
- Camera permission prompts cannot be cancelled by JavaScript. Stop prevents subsequent capture and releases any stream delivered late, but the browser/OS may keep its prompt open.
- Worker/model failures are shown without crashing. A functioning camera preview may remain active after inference failure until the user stops it.
- No recording, live-frame uploads, login, calibration, reference comparison, final quality gate, persisted session or final assessment API is included.
- Almat provides camera events and the inference adapter; Zhanel connects calibration/analysis and session APIs; Diana coordinates media/quality contracts. Review shared fields and fixtures before merging cross-feature integrations.
- Existing diagrams describe the broader proposal and are preserved. The ADR and this document describe the implemented slice.

Asset sources and runtime behavior: [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web), [official sample image](https://storage.googleapis.com/mediapipe-assets/pose.jpg), [Pose Lite model revision 1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task), [Electron permissions](https://www.electronjs.org/docs/latest/api/session#sessetpermissionrequesthandlerhandler), [Vite prerequisites](https://vite.dev/guide/). MediaPipe package license/NOTICE remain in the installed package; downloaded assets are fetched from Google during setup rather than relicensed by this repository.
