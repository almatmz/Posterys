# AI Assistance Log

## Use statement

OpenAI ChatGPT/Codex assisted with application-code generation and debugging and documentation drafting. Affected areas include the Web/Desktop camera scaffold, posture geometry, session/upload integration, the shared PA1 and PA2 documents.

## Key prompts

The following are condensed English translations of requests from the development discussion.

| Request                                                                                                                                                                             | Affected work                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Explain the architecture and files, then build Web/Desktop navigation, camera permission/start/stop and a MediaPipe proof of concept. Preserve the existing prototype and diagrams. | POST-15 scaffold, contracts, tests and setup documentation                                            |
| Account for frame dimensions in posture geometry and test different aspect ratios.                                                                                                  | Geometry correction and regression tests                                                              |
| Connect Start/Stop to the session API; preserve the session/reference on Pause/Resume and reset them for a new session.                                                             | Session controller, API/UI integration and tests                                                      |
| Cancel stale uploads, reject late responses and add a timeout and file-change test.                                                                                                 | Upload lifecycle and browser/unit checks                                                              |
| Draft PA1 document                                                                                                                                                                  | Charter, research synthesis,and task/contribution record                                              |
| Make targeted PA2 updates, consolidate extra files                                                                                                                                  | Original structure/prose retained; scope/status corrections and compact PA2 sections; `.puml`diagrams |
| Finalise PA2 ; verify domestic tests.                                                                                                                                               | source-based Standards check, pilot preparation, UX consolidation and verification evidence           |

[Implementation evidence](pa1/task-board.md) · [Shared research and references](pa1/shared-research.md)
