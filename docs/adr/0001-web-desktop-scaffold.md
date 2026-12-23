# Shared Web and Desktop camera scaffold

Date: 12 December 2026. Implementation: POST-15. Status: implemented proposal, **pending team review**.

Repository organisation update, 24 December 2026: the prototype's `src/`, `tests/`, `config/` and `requirements.txt` now live under `legacy/python-prototype/`. The original decision below records their placement on 12 December. Runtime choices and the local-live processing boundary are unchanged.

## Context

The existing repository contains a Python/OpenCV prototype and earlier analysis/design materials. The next stage needs a common Web/Desktop shell, reliable local camera lifecycle and a MediaPipe runtime proof of concept. POST-14 owns assessment/session integration. A server must not receive the live camera stream to perform local monitoring.

## Decision

Keep this repository. Preserve `src/`, `tests/`, `config/`, diagrams and existing documents at their current paths as previous-stage material. Add the new code under `apps/`, and shared draft schemas and examples under `contracts/` and `fixtures/`.

Use React and TypeScript with Vite for the shared client and Electron for the initial Windows Desktop shell. Choose Node.js 24 LTS for reproducible development (minimum 22.12). Use MediaPipe Tasks Vision 1.4.0 with the Pose Lite float16 model, revision 1, in a CPU Web Worker. Start with CPU for a predictable baseline; do not claim GPU support or measured real-time performance before testing. The UI schedules at most one request at a time, up to 12 fps.

Models and version-matched WASM are prepared locally at setup. Model and sample downloads have pinned SHA-256 values. Runtime inference makes no CDN requests. Package versions are recorded in `package-lock.json`; API dependencies are recorded in `apps/api/uv.lock`.

Electron loads the same build through the secure `posterys://app` scheme. It uses a sandboxed renderer, context isolation, disabled Node integration, restricted navigation and explicit video-only permission handling. No preload bridge is needed yet. A built local Desktop run and development run are separate documented commands; an installer, signing, auto-updates, tray and background operation are later work.

Add a minimal FastAPI `/health` route for the shell/API handoff. No auth, session persistence, database or camera endpoint receiving frames is included. API outages do not prevent local camera or sample processing.

## Consequences and handoffs

The browser and Desktop share UI, camera logic and inference. Python legacy code is a reference; its MediaPipe legacy API and OpenCV window are not embedded into Electron. The team must review the browser runtime baseline before declaring it final.

Almat owns capture, frame scheduling, adapter and Desktop permissions. Zhanel owns calibration, geometry and session REST APIs. Diana owns media jobs and coordinates quality/coverage rules with Zhanel. Shared schemas are provisional until reviewed together. No fabricated team approval or final posture score is recorded.

Windows is the first development target. Native macOS camera permission, packaging and runtime checks remain pending. Physical-camera checks are separate from simulated-camera automation. See [setup and verification](../web-desktop-scaffold.md).
