# Posterys

## Current development stage

POST-15 adds the shared Web/Desktop camera scaffold in this repository. New code lives in `apps/client/` (React, TypeScript, Vite, Electron and local MediaPipe) and `apps/api/` (FastAPI health, local session and image-assessment endpoints). Shared **draft** handoffs live in `contracts/` and `fixtures/`. POST-14 adds experimental front-view calibration and posture comparison; POST-16 adds an initial JPEG/PNG image-upload and results scaffold. Server-side pose inference and posture measurements, video assessment and durable persistence remain planned.

POST-18 adds explicit camera selection, device-change/interruption handling and a UI based on the five original mockups. Monitor, Photo / video, Results, Sessions and Settings share one Web/Desktop shell. Results use real image-quality responses; history, PDF, background capture and native reminder controls are visibly unavailable until their feature work is implemented. See the [POST-18 behaviour and checks](docs/web-desktop-scaffold.md#post-18-camera-integration-and-interface).

## PA1 project material

- [Project charter and acceptance baseline](docs/pa1/charter.md)
- [User evidence, literature review and system/technology comparisons](docs/pa1/shared-research.md)
- [Tasks and contribution](docs/pa1/task-board.md) · [YouTrack board](https://wnxsts.youtrack.cloud/projects/POST/issues)
- [AI assistance log](docs/ai-log.md)

[Ten-week team plan](docs/project-plan.md#8-ten-week-project-plan): work for every member each week, existing POST milestones, effort estimates and a zero-cash budget. [Task/assignee snapshot](docs/pa1/task-board.md).

## Run the current application

For PA2, see the [requirements, architecture, plan and verification package](docs/pa2/README.md). The [December technical-concept adaptations](docs/architecture-draft.md#8-current-course-implementation-and-design-rationale) retain the confirmed course MVP: all live inference stays local; only explicitly submitted media is processed by the API. Current course diagrams and editable sources are in [diagrams/pa2](diagrams/pa2/README.md). The [supervisor feedback and responses](docs/pa2/README.md#supervisor-feedback-and-response) are recorded with the PA2 materials; the [original UX mockups](docs/ux/README.md) remain the visual baseline.

### Prerequisites

Install Git, [Node.js 24](https://nodejs.org/en/download) with npm, and [uv](https://docs.astral.sh/uv/getting-started/installation/). Python 3.12 is installed through uv in the setup below. Windows is the verified Desktop target; macOS Desktop verification is pending.

On Windows, uv can be installed with the [officially documented WinGet command](https://docs.astral.sh/uv/getting-started/installation/#winget):

```powershell
winget install --id=astral-sh.uv -e
```

Reopen the terminal after installing tools. Confirm `node --version` reports version 24 and that `npm --version` and `uv --version` work. If a command is not recognized, complete its installation/PATH setup first.

### First-time setup

Clone or download the repository from GitHub and open a terminal in its root, the directory containing this README. Run:

```text
uv python install 3.12
uv sync --project apps/api --python 3.12 --locked
npm --prefix apps/client ci
npm --prefix apps/client run setup:assets
```

These commands create the API environment and install the client dependencies and local MediaPipe assets from the committed dependency files. Internet access is required for initial downloads. Generated environments, dependencies and model assets are recreated locally and are not committed to Git.

### Start the application

From the repository root, terminal 1 starts the API:

```text
uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Wait for `Uvicorn running on http://127.0.0.1:8000` and leave this terminal running. [API health](http://127.0.0.1:8000/health) should return `status: ok`; [API documentation](http://127.0.0.1:8000/docs) is available while it runs.

In terminal 2, also from the repository root, start **one** client:

| Client  | Command                        | Where it opens                                |
| ------- | ------------------------------ | --------------------------------------------- |
| Web     | `node scripts/dev.mjs web`     | Open `http://127.0.0.1:5173` in a browser.    |
| Desktop | `node scripts/dev.mjs desktop` | Opens a separate Electron application window. |

Both development modes use port 5173. Close Desktop or stop Web with Ctrl+C before switching. A browser can also open the same URL while Desktop development is running. Keep the API terminal running for either client; stop it with Ctrl+C when finished.

**Monitor** is the starting screen. Choose **Start camera** or **Try sample image**. The sample runs actual local pose inference without camera permission. Camera and sample processing remain usable when the API is offline.

**Start camera** creates a seated assessment session after camera permission succeeds. **Pause / Resume camera** retain its ID and calibration. **Stop**, navigation away from Monitor, or switching to the sample ends it and clears calibration. To change cameras, Stop, select a device, then Start and calibrate again. The session panel shows aggregate counters and synchronization errors; use **Retry synchronization** if the API was offline. Sessions are held in server memory only, and pending client summaries are lost on reload/exit. No live frames or landmarks are uploaded.

In **Photo / video**, choose or drop one JPEG/PNG, choose its view, give processing consent and click **Analyze image**. Successful checks open **Results**; the selected image and result remain available during navigation in the current app run. Selecting a different file/view or withdrawing consent invalidates the previous result. Leaving a pending upload aborts it. **Results → Sessions** shows the latest in-memory live summary; **Settings** displays the planned, disabled background/reminder controls.

Repeat only the start commands on later launches. Reinstall dependencies after lockfile changes and rerun asset setup when required by an asset/runtime update. The client shortcuts do not start the API; run it separately for session synchronization and image submission.

For Desktop, stop the Web development server first and run `npm run dev:desktop` from `apps/client`. To run the built Desktop client, use `npm run build` followed by `npm run desktop`. Downloaded runtime assets are local after setup; no CDN is contacted during inference.

- [Complete setup, architecture, verification and limitations](docs/web-desktop-scaffold.md)
- [POST-14: live assessment, setup and limitations](docs/POST-14/README.md)
- [POST-16: media upload and results scaffold](docs/POST-16/README.md)
- [Architecture decision and integration owners](docs/adr/0001-web-desktop-scaffold.md)
- [Draft contracts and review checklist](contracts/README.md)
- [Previous-stage materials and preserved diagrams](docs/archive/README.md)

## Previous stage Python prototype and research

The remaining sections describe the earlier Python prototype and research/design stage. They are preserved as historical context; their planned implementation status and feature assignments do not describe the new scaffold. See the current-stage links above for the new runtime and handoffs. The prototype source, tests, configuration and dependencies are now isolated in `legacy/python-prototype/`. PlantUML diagrams, image exports and UX mockups remain at their existing paths.

**Diploma topic:** Development of an Integrated Software System for Primary Comprehensive Body Posture Analysis and Muscle Strain Prevention Based on Computer Vision.

## Problem, users and expected outcomes

Initial interviews describe prolonged seated work, forgotten breaks, and difficulty noticing posture changes while concentrating. They also identify concerns about camera privacy, inaccurate feedback, and intrusive reminders. These findings inform the requirements; recognition accuracy and preventive benefits remain to be evaluated.

**Target users:** university students and people performing prolonged computer-based work, including IT and office workers.

**Aim:** develop an integrated web and desktop system for preliminary camera-based posture feedback and preventive reminders.

**Expected outcomes:** shared web/desktop workflows, seated and full-body analysis, understandable results with quality warnings, consent-controlled history and reports, and documented evaluation of detection quality, performance and usability.

## Team and responsibilities

| Member                      | Group   | Planned feature ownership                                                                                     |
| --------------------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| Muzdybay Almat Amanzholuly  | SE-2413 | Seated monitoring: CV rules, backend integration, client workflow and tests.                                  |
| Samatova Zhanel Samatovna   | SE-2419 | Full-body assessment: CV pipeline, backend APIs, client workflow and tests.                                   |
| Diana Sabulla Ziyadullakyzy | SE-2401 | Background monitoring and analytics: CV quality/timing rules, backend statistics, desktop workflow and tests. |

All members contribute to computer vision, backend development, client integration, testing and documentation. Feature ownership identifies a coordinator; it does not restrict a member to one technical layer. Contributions must be recorded through each member's own Git account and reviewed by another team member.

**Supervisor:** Нәдіров Нұртас Қонысұлы.

## Scope

**Planned scope:** seated live feedback; guided full-body live and photo/video assessment; reference calibration and quality checks; desktop background monitoring and configurable reminders; history, statistics, preventive information and PDF reports; privacy and storage controls. Desktop targets are Windows and macOS; web workflows use a browser.

**Outside the initial scope:** native mobile apps, footprint analysis, clinical diagnosis, direct measurement of muscle tension, and proof of long-term clinical effectiveness.

## Current development status

- A local Python webcam prototype is implemented; the team has reported successful operation on Windows.
- It automatically captures a stable reference, displays GOOD POSTURE / BAD POSTURE relative to it, and shows NO DATA when landmarks are unreliable.
- EXIT, Esc, Q and the window close control finish the session and release the camera.
- The prototype processes camera frames locally without recording or uploading them.
- Three editable PlantUML diagrams and their image exports have been prepared. The component diagram is a draft hybrid proposal.
- Five static UI mockups cover seated monitoring, full-body assessment, results, background operation and history/reminders. See [UX mockups](docs/ux/README.md). Usability evaluation is pending.
- React/Electron clients, FastAPI integration, background operation, database storage, full-body assessment and PDF reports are planned.
- macOS execution, formal camera evaluation and the remaining submission materials are pending. See the documentation index.

GOOD POSTURE means within the chosen reference thresholds; the prototype does not verify that the reference is healthy. The thresholds are experimental and measure selected 2D head/shoulder changes.

## Technologies

**Current prototype:** Python, MediaPipe Pose 0.10.21, OpenCV, NumPy and standard-library unittest. Dependency versions are recorded in `legacy/python-prototype/requirements.txt`; the prototype uses the legacy mp.solutions.pose API.

**Draft target stack:** React, Electron, local MediaPipe inference for seated monitoring, Python/FastAPI for user-requested full-body analysis, and PostgreSQL. Alternatives and rationale are documented in the technology comparison; this target stack is not yet the implemented integrated product.

## Platforms and prerequisites

Use 64-bit CPython 3.10 for the commands below, Git, and an accessible webcam. Create a virtual environment separately on each computer.

| Platform | Installation target                            | Verification status                                                      |
| -------- | ---------------------------------------------- | ------------------------------------------------------------------------ |
| Windows  | x86-64; Python 3.10                            | Existing prototype run reported by the team; formal test record pending. |
| macOS    | macOS 13+; Intel or Apple Silicon; Python 3.10 | Instructions provided; native installation and camera test pending.      |

The macOS 13+ target follows the published wheels for the pinned OpenCV version. Package availability does not establish that the application has been tested on that platform.

## Setup and execution

If the repository has been published and your account has access, clone it into a new directory. Repository contents and access have not been verified for this README package:

```text
git clone https://github.com/almatmz/Posterys.git
cd Posterys
```

### Windows - PowerShell

```powershell
cd legacy/python-prototype
py -3.10 -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe .\src\prototype.py
```

### macOS - Terminal

Install Python 3.10 first, then run:

```bash
cd legacy/python-prototype
python3.10 -m venv venv
./venv/bin/python -m pip install --upgrade pip
./venv/bin/python -m pip install -r requirements.txt
./venv/bin/python src/prototype.py
```

Allow camera access when requested. On macOS, camera permissions are managed in System Settings > Privacy & Security > Camera for the application used to launch the prototype.

Keep the camera fixed, use sufficient light, and include the face and both shoulders. Sit upright and hold still for approximately three seconds during automatic setup. Unstable or missing observations restart setup. Restart the application to capture a different reference.

## Testing

Run the core tests from `legacy/python-prototype/`, using the prototype environment created above. From the repository root, change to that directory first with `cd legacy/python-prototype`.

Windows:

```powershell
.\venv\Scripts\python.exe -m pip check
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

macOS:

```bash
./venv/bin/python -m pip check
./venv/bin/python -m unittest discover -s tests -v
```

Automated tests use synthetic landmarks and check reference capture, quality gating, image scale/aspect handling, and status changes. They do not establish real-camera accuracy or native GUI compatibility.

Manual checks on each target platform:

1. Complete setup while sitting upright; expect GOOD POSTURE.
2. Tilt the shoulders or move the head relative to the reference; check for BAD POSTURE and recovery when returning.
3. Cover the camera or move required landmarks out of view; expect NO DATA.
4. In separate runs, exit using EXIT, Esc and the window close control; confirm the process ends and releases the camera.

Record the OS, CPU architecture, Python version, camera/setup conditions, expected and actual outcomes, and defects. A formal evaluation plan must define labelled data, metrics, measurement conditions and a baseline.

## Documentation and project tracking

- [Documentation index and submission status](docs/README.md)
- [UX mockups and requirement mapping](docs/ux/README.md)
- [Supervisor review report — Google Docs](https://docs.google.com/document/d/1ozC7s9Gv_CD32tUh_pMsK2LaQbnglrGmf8uyfv52y80/edit)
- [System Context source](diagrams/system_context_diagram.puml)
- [Use Case source](diagrams/use_case_diagram.puml)
- [Draft Component source](diagrams/component_diagram.puml)
- [GitHub Issues - task tracking](https://github.com/almatmz/Posterys/issues)

## Source code and configuration

The implemented Python webcam prototype is organised by component. The paths below are relative to `legacy/python-prototype/`:

- `src/prototype.py`: compatible launch entry point and command-line options.
- `src/posterys/app.py`: camera capture, MediaPipe inference and OpenCV display.
- `src/posterys/measurements.py`: landmark validation and image measurements.
- `src/posterys/detector.py`: reference capture, smoothing and status rules.
- `src/posterys/ui.py`: window layout and feedback colours.
- `src/posterys/configuration.py`: JSON configuration loading and validation.
- `requirements.txt`: pinned runtime dependencies.
- `config/prototype.example.json`: runnable configuration example.

Use the updated launch and test commands above. See
[configuration instructions](legacy/python-prototype/config/README.md) for optional settings. The planned
web, backend and desktop integration components are not implemented by this change.
