# Posterys MTR Prototype Evidence

**Student:** Almat Muzdybay, SE-2413

**Technical snapshot:** 26 December 2026, application revision [`020fba5`](https://github.com/almatmz/Posterys/commit/020fba5)

The prototype supports an integrated local camera, calibration, feedback and session workflow. This page records Almat's implementation evidence and the current technical checks. [Progress and task status](progress.md) records the read-only YouTrack snapshot, burndown, delivery rate and schedule/cash variance. The repository submission snapshot is identified by the [`mtr` tag](https://github.com/almatmz/Posterys/tree/mtr). The individual Word report and live demonstration remain separate submission steps. These records do not establish an overall project-completion percentage.

## Core demonstration

Start the API and Web or Desktop using the [project setup](../../README.md#run-the-current-application). The following live demonstration scenario uses a physical camera; the automated checks below use simulated camera input. Record which input is used in the actual demonstration. The assignment requires a working prototype demonstration, without prescribing a physical camera.

| Step | Action                                                                        | Expected observation                                                                                                            |
| ---- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1    | On Monitor, select a camera and Start; grant access.                          | Local preview/landmarks, frame-quality guidance and a session status/ID. No live image or landmarks are uploaded.               |
| 2    | Keep the face and shoulders visible and Calibrate for at least three seconds. | A stable reference becomes ready; fresh suitable input can show GOOD POSTURE with Within the reference range.                   |
| 3    | Change head/shoulder position, then return.                                   | Reference-relative measurements and feedback change. Low/Normal/High sensitivity uses the current session-settings integration. |
| 4    | Obstruct the required view or move out of frame, then recover.                | Unusable input clears valid posture feedback and displays recovery hints; tracking resumes when suitable input returns.         |
| 5    | Pause and Resume.                                                             | The session ID and completed reference remain; paused time is excluded from assessed/unknown counters.                          |
| 6    | Stop, then start again.                                                       | Capture is released and the summary is finished. A new session needs a new reference.                                           |

Optional supporting scenario: select a JPEG/PNG in Photo / video, inspect its local preview, grant consent and Analyze image. Results displays actual quality/recovery information and unavailable posture measurements. This is an image-quality flow, not a completed full-body assessment.

## Automated verification

The full regression checks below passed on Windows on 26 December 2026 against application revision `e02e661`. They are retained as results for that revision; the later demo-image change is checked separately below. Reproduction commands run from the repository root after setup.

| Check                                             | Observed result                                | Reproduction command                    |
| ------------------------------------------------- | ---------------------------------------------- | --------------------------------------- |
| Client unit/contract/lifecycle tests              | 102 passed in 11 files                         | `npm --prefix apps/client test`         |
| API tests                                         | 13 passed                                      | `uv run --directory apps/api pytest`    |
| Chromium end-to-end scenarios                     | 22 passed; reported test duration 57.6 seconds | `npm --prefix apps/client run test:e2e` |
| TypeScript, asset validation and production build | Passed                                         | `npm --prefix apps/client run build`    |

The browser run covered camera selection/removal, stale input, calibration/session lifecycle, frame-quality blocking/recovery, sensitivity synchronization and image upload/cancellation. It used simulated camera input, real local sample inference and the actual local API. The API run emitted an upstream Starlette/httpx deprecation warning; assertions passed. These results do not measure physical-camera accuracy, latency, endurance or independent clean-machine setup. Built Electron evidence from earlier runs remains dated evidence in the [evaluation plan](../evaluation-plan.md#11-current-webdesktop-proof-of-concept); no new native Electron run is claimed here.

The subsequent demo-image check on 26 December covered the application/image change committed as `020fba5`. In Chromium, **Try sample image** loaded the local `reference_pose.webp` at 1024 × 1024, the real model returned 33 landmarks and **Pose detected**, and all four quality categories were OK with **Suitable for tracking**. Stop cleared the landmarks, and no page errors were observed. TypeScript, pinned-asset checks and the production build passed; the bundled image matched the source file. This focused check does not replace a full regression run on `020fba5` or establish posture correctness from the demo image.

## Almat's contribution

| Deliverable                                                                                                            | Date             | Commit evidence                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------- |
| POST-18 device selection/interruption handling, camera-to-live integration and shared mockup-based Web/Desktop screens | 23 December 2026 | [`26a1579`](https://github.com/almatmz/Posterys/commit/26a1579) |
| Compact responsive layouts, reachable camera controls and shorter expandable guidance                                  | 23 December 2026 | [`7d080a8`](https://github.com/almatmz/Posterys/commit/7d080a8) |
| Isolated legacy prototype, repaired imports/commands and CI references                                                 | 24 December 2026 | [`ae8c293`](https://github.com/almatmz/Posterys/commit/ae8c293) |
| Project/legacy README separation and repository navigation                                                             | 24 December 2026 | [`1757efe`](https://github.com/almatmz/Posterys/commit/1757efe) |
| Architecture/code mapping and implemented/planned boundaries                                                           | 24 December 2026 | [`771c45d`](https://github.com/almatmz/Posterys/commit/771c45d) |

These commits are present in the inspected application history. POST-17 smoothing/settings is Zhanel's increment and POST-19 quality checks is Diana's increment; they are integrated dependencies, not claimed as Almat's individual implementation. Their merges are [PR 7](https://github.com/almatmz/Posterys/pull/7) and [PR 8](https://github.com/almatmz/Posterys/pull/8). No completed peer-review record is attached to this MTR evidence yet; a merge alone is not evidence of an individual review.

The shared React UI keeps Web/Desktop workflows consistent. Local worker inference preserves the live-processing boundary while capture ownership and generation/request identities prevent stale permission or API responses from replacing current state. Pause retains the allocated stream/reference; Stop releases capture and freezes the session summary. The [architecture](../architecture-draft.md), [camera integration](../web-desktop-scaffold.md#post-18-camera-integration-and-interface) and [contracts](../../contracts/README.md) provide the shared technical detail.

## Shared materials and remaining submission work

| Material                          | Evidence or remaining action                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Requirements, architecture and UX | [Requirements](../requirements.md), [architecture](../architecture-draft.md), [diagrams](../../diagrams/README.md), [original mockups](../ux/README.md)                                                                                                                                                                              |
| Integrated team increments        | [POST-17 calibration/settings](../POST-17/README.md), [POST-19 frame quality](../POST-19/README.md)                                                                                                                                                                                                                                  |
| Delivery plan and risks           | [Project plan and dated risk review](../project-plan.md#10-mtr-risk-review-26-december-2026); delivery dates and estimates are preserved, with current mitigation evidence and remaining actions. |
| Task status                       | [26 December tracker snapshot](progress.md#current-task-status): 18 Done, 3 Develop, 3 Backlog. The [20 December snapshot](../pa1/task-board.md) is retained as history. |
| Progress analysis                 | [Progress record](progress.md): fixed-scope burndown, weekly issue throughput, original/revised deadline comparison and 0 KZT cash variance. Actual working hours were not tracked; no actual effort or overall diploma percentage is invented. |
| Individual submission             | Prepare Almat's Word report with own tasks, deliverables, commit/PR/review evidence, progress and the AI Use Statement; reference shared team artefacts by repository links.                                                                                                                                                         |
| Frozen revision                   | The [`mtr` tag](https://github.com/almatmz/Posterys/tree/mtr) identifies this repository submission snapshot, including its documentation. Keep the submitted tag fixed; later development continues on branches. |

## AI use statement

OpenAI ChatGPT/Codex assisted Almat with camera/session integration, UI implementation and layout refinement, tests, repository organization and documentation, including this MTR preparation. Key requests are recorded in the [AI assistance log](../ai-log.md). This statement describes the assistance evidenced in Almat's work; it does not assert how teammates used AI. Individual technical explanations and reproduction of the work remain the student's responsibility. AI tools must not be used while answering the MTR oral questions.
