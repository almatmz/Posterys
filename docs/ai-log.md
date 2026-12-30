# AI Assistance Log

## Use statement

OpenAI ChatGPT/Codex assisted with application-code generation and debugging and documentation drafting. Affected areas include the Web/Desktop camera scaffold, posture geometry, session/upload integration, the shared PA1/PA2 documents and MTR preparation.

## Key prompts

The following are condensed English translations of requests from the development discussion.

| Request                                                                                                                 | Affected work                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Build Web/Desktop navigation, camera permission/start/stop and a MediaPipe proof of concept.                            | POST-15 scaffold, contracts, tests and setup documentation                                            |
| Account for frame dimensions in posture geometry and test different aspect ratios.                                      | Geometry correction and regression tests                                                              |
| Connect Start/Stop to the session API; preserve the session/reference on Pause/Resume and reset them for a new session. | Session controller, API/UI integration and tests                                                      |
| Cancel stale uploads, reject late responses and add a timeout and file-change test.                                     | Upload lifecycle and browser/unit checks                                                              |
| Draft PA1 document                                                                                                      | Charter, research synthesis,and task/contribution record                                              |
| Make targeted PA2 updates                                                                                               | Original structure/prose retained; scope/status corrections and compact PA2 sections; `.puml`diagrams |

## Later requests

| Request                                                                                                             | Affected work                                                                                               |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| connect camera selection and recovery to live assessment, and align the application with the five original mockups. | Camera/device lifecycle, local inference integration, shared pages                                          |
| Isolate the old Python prototype and simplify architecture documentation.                                           | `legacy/python-prototype/`, import/CI/link updates, repository navigation and architecture/code mapping     |
| Build the upload interface and job-status integration                                                               | Media-job contracts; upload progress, cancellation/retry, local MP4 sampling and real API regression checks |

[Implementation evidence](pa1/task-board.md) · [MTR evidence](mtr/README.md) · [Shared research and references](pa1/shared-research.md)
