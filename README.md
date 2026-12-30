# Posterys

Posterys is a shared Web/Desktop application for preliminary posture feedback during seated computer use and media-based assessments. It is intended for students and people who spend long periods working at a computer. Live camera processing runs on the user's device. Selected images, or JPEG frames sampled from a selected video, are sent only after consent and submission; original video and audio are not uploaded.

## Current implementation

- **Monitor:** camera selection, local MediaPipe landmarks, quality/recovery guidance, reference calibration, smoothed posture-change feedback, sensitivity controls and Start/Pause/Resume/Stop.
- **Photo / video and Results:** JPEG/PNG selection, local landmark preview and synchronous image-quality checks. The [POST-21 flow](docs/POST-21/README.md) connects image uploads and locally sampled MP4 JPEG frames to the [POST-22 job API](docs/POST-22/README.md), with progress, cancellation/retry, status polling and results using POST-20 measurement definitions.
- **Sessions:** create/finish synchronization and the latest in-memory session counters.

Current limitations: server pose measurements require the optional Python MediaPipe runtime and model described in [POST-22 configuration](docs/POST-22/README.md#configuration). Without them, jobs complete with quality checks and unavailable angles. Durable history, background monitoring, native reminders and PDF export are not implemented; their controls are unavailable. GOOD POSTURE means within the user's selected reference range; it does not establish that the reference is medically healthy.

## Repository structure

```text
apps/
  client/                  # React UI, local CV and Electron shell
  api/                     # FastAPI backend: sessions, image quality and media jobs
contracts/                 # Shared data formats and OpenAPI snapshot
fixtures/                  # Example inputs and responses for tests/integration
scripts/                   # Development launchers
docs/                     # Requirements, architecture, plans and verification
diagrams/                 # Editable diagram sources and image exports
legacy/
  python-prototype/        # Earlier Python source, tests and configuration
README.md
```

The client and API are separate applications. The API is a modular monolith: one FastAPI application containing session and media modules. Live inference/calibration run in the client; the API receives session summaries, explicitly submitted images and consented sampled video frames. See the [architecture overview](docs/architecture-draft.md#architecture-at-a-glance).

## Run the current application

### Prerequisites

Install Git, [Node.js 24](https://nodejs.org/en/download) with npm, and [uv](https://docs.astral.sh/uv/getting-started/installation/). The setup below installs Python 3.12 through uv. Windows is the verified Desktop target; native macOS validation is pending.

On Windows, uv can be installed with the [official WinGet command](https://docs.astral.sh/uv/getting-started/installation/#winget):

```powershell
winget install --id=astral-sh.uv -e
```

If WinGet is unavailable, use the [official PowerShell installer](https://docs.astral.sh/uv/getting-started/installation/#standalone-installer) instead:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

After installing tools, close and reopen the terminal application. If using the VS Code terminal, fully exit and reopen VS Code so its terminals inherit the updated PATH. Then check:

```text
node --version
npm --version
uv --version
```

Node must report version 24. If PowerShell reports that `uv` is not recognized, its installation or PATH setup is incomplete; finish this prerequisite before running the commands below. A repository clone does not install system tools. `.tools/` is optional local tooling and is not required or distributed through Git.

### First-time setup

Clone or download the repository and open a terminal in its root, the directory containing this README. Run:

```text
uv python install 3.12
uv sync --project apps/api --python 3.12 --locked
npm --prefix apps/client ci
npm --prefix apps/client run setup:assets
```

Environments, client dependencies and MediaPipe assets are created locally from the committed dependency files. Initial downloads require internet access. Repeat dependency/asset setup after relevant lockfile or runtime-asset changes.

### Start the application

Terminal 1, from the repository root:

```text
uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Leave it running. [API health](http://127.0.0.1:8000/health) should report `status: ok`; interactive API documentation is at [localhost:8000/docs](http://127.0.0.1:8000/docs).

Terminal 2, also from the repository root, starts one client:

| Client  | Command                        | How to open                                |
| ------- | ------------------------------ | ------------------------------------------ |
| Web     | `node scripts/dev.mjs web`     | Open `http://127.0.0.1:5173` in a browser. |
| Desktop | `node scripts/dev.mjs desktop` | Opens a separate Electron window.          |

Both development modes use port 5173. Close Desktop or stop Web with Ctrl+C before switching. A browser can also open the same URL while Desktop development runs. The client launcher does not start the API. Stop the API terminal with Ctrl+C when finished.

On later launches, repeat only the start commands. The API is needed for session synchronization and image submission; local camera/sample inference works while it is offline.

## Try the application

1. On **Monitor**, Start camera, allow access and Calibrate with your face and shoulders visible. Pause/Resume retain the reference; Stop releases the camera and clears it. Stop before changing devices and collect a new reference afterward. **Try sample image** demonstrates landmark detection, not a correct posture or a live reference.
2. On **Photo / video**, choose **Quick image quality check** for synchronous JPEG/PNG quality checks, or **Assessment job** for JPEG/PNG and sampled MP4 processing. Select one file and its view, consent and submit. **Results** shows quality and available measurements; server angles require the optional pose runtime described above. See [POST-21](docs/POST-21/README.md#acceptance-and-verification) for test inputs and expected results.
3. **Results → Sessions** shows the latest in-memory summary. Reloading the client or restarting the API does not provide durable history. Pending uploads are cancelled on departure; completed media results remain available during navigation in the same app run.

See the [complete run instructions and troubleshooting](docs/web-desktop-scaffold.md) for environment configuration, building Desktop and camera/runtime limitations.

## Verification

From the repository root, after setup:

```text
uv run --directory apps/api pytest
npm --prefix apps/client test
npm --prefix apps/client run build
```

Browser and built Desktop checks are documented in [automated verification](docs/web-desktop-scaffold.md#automated-verification). Recorded results and remaining physical-camera/performance checks are in the [evaluation plan](docs/evaluation-plan.md). Legacy prototype installation and tests have their own [README](legacy/python-prototype/README.md).

## Team

| Member          | Feature coordination                          |
| --------------- | --------------------------------------------- |
| Almat Muzdybay  | Seated monitoring and Web/Desktop integration |
| Zhanel Samatova | Full-body assessment                          |
| Diana Sabulla   | Background monitoring and analytics           |

All three members contribute across CV, backend, client integration, testing and documentation. Detailed responsibilities and milestones are in the [team delivery plan](docs/project-plan.md). Supervisor: Nurtas Nadirov.

## Documentation

- [Documentation index](docs/README.md): requirements, research, design decisions, task evidence and PA1/PA2 materials.
- [Architecture](docs/architecture-draft.md) and [integration contracts](contracts/README.md).
- [UX mockups](docs/ux/README.md) and [diagram sources/exports](diagrams/README.md).
- [Legacy prototype instructions](legacy/python-prototype/README.md) and [preserved-material index](docs/archive/README.md).
