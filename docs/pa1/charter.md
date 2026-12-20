# Posterys Project Charter

Version 1.0 · 17 December 2026

## Project identity and problem

- **Project:** Posterys
- **Programme:** Software Engineering, Astana IT University
- **Supervisor:** Nurtas Nadirov

The diploma topic is the development of an integrated software system for preliminary body-posture analysis and muscle-strain prevention using computer vision. The course MVP focuses on observable seated head/shoulder relationships, a limited image workflow and desktop reminders.

Adult students and office workers can remain absorbed in computer work and miss changes from their chosen sitting position. The [user evidence](shared-research.md#reported-user-evidence) identifies privacy concerns, differing reminder preferences and a need for understandable feedback. Posterys addresses these needs through local live-camera processing, explicit image-processing consent, visible measurements and quality states.

The engineering work combines camera lifecycle control, local inference, calibration, session timing, image/API integration and desktop notifications. The measurements describe reference-relative changes or projected image relationships; they do not establish a diagnosis or directly measure muscle tension.

## Stakeholders and responsibilities

| Member or stakeholder | Responsibility |
| --- | --- |
| Muzdybay Almat Amanzholuly, SE-2413 | Web/Desktop shell, camera/runtime integration, seated/reminder UI integration and tests |
| Samatova Zhanel Samatovna, SE-2419 | Calibration, posture geometry, session contracts and supported image measurements |
| Diana Sabulla Ziyadullakyzy, SE-2401 | Media validation, quality rules and evaluation coordination |
| Adult students and office workers | Target users of feedback, capture controls and reminders |
| Supervisor and course assessors | Scope, technical justification and evaluation review |

Feature owners coordinate work across the UI, API and CV layers. [Tasks and contribution evidence](task-board.md) identify the implemented work and follow-up packages.

## Aim and measurable objectives

Deliver a reproducible single-user Web/Desktop MVP within the ten-week course.

1. Provide reliable camera controls and front-view calibration: SC-01 through SC-03.
2. Integrate session summaries and consented image assessment with clear failure states: SC-04 through SC-06.
3. Add configurable reminders during active desktop monitoring: SC-07.
4. Measure performance and evaluate reference-relative feedback on independently labelled observations: SC-08 and SC-09.
5. Maintain reproducible setup, tests and contribution records: SC-10.

## Expected outcomes

A runnable shared client and Windows desktop build; documented geometry and session/image contracts; limited JPEG/PNG assessment; configurable reminders; automated tests; and an evaluation report with measured results and limitations.

## Prior work and baseline

The baseline is commit [e093ed3](https://github.com/almatmz/Posterys/commit/e093ed3f195fa14effa0a9ff408a624ec615a9aa).

| Area | Baseline status |
| --- | --- |
| Web/Desktop and camera | React/Electron interface, permission handling, Start/Pause/Resume/Stop and local MediaPipe worker |
| Seated assessment | Experimental front-view reference capture and pixel-space head/shoulder comparison |
| Sessions | Process-memory create/read/finish API, counters, retries and UI integration |
| Image workflow | JPEG/PNG validation, consent, quality response and cancellation/timeout handling |
| Supporting material | Contracts, fixtures, setup instructions, preserved prototype and diagrams |
| Remaining implementation | Image posture measurements, desktop reminders and formal performance/CV evaluation |

The image API currently returns `NO_DATA` for posture analysis and `NOT_EVALUATED` for server person visibility. The course MVP adds the limited measurement result described below.

Baseline verification passed 61 client tests, 9 API tests, 12 legacy tests and 13 browser scenarios, plus the production build and built Electron API smoke checks. [CI evidence](https://github.com/almatmz/Posterys/actions/runs/49876220064) records the automated run. Native macOS validation remains pending.

## Course MVP in scope

| Area | Deliverable |
| --- | --- |
| Platforms | Shared Chromium Web UI and Electron client; native acceptance testing on Windows x64 |
| Seated monitoring | Local inference, front-view calibration, reference-relative feedback and explicit missing-data states |
| Image assessment | Consented JPEG/PNG processing, quality checks and at least two documented front-view 2D measurements |
| Sessions | Predictable create/finish requests, aggregate timing and error recovery; process-memory storage |
| Desktop reminders | Enable/mute, deviation-duration and repeat settings during active monitoring |
| Evaluation | Geometry/lifecycle tests, physical-camera scenarios, performance measurements and a labelled feasibility pilot |

Candidate image measurements are shoulder-line angle and horizontal head offset normalised by shoulder span. They require image dimensions and visible landmarks. A single image provides projected geometry; reference-relative change requires a separate personal reference.

## Outside the course MVP

MP4 assessment, comprehensive 3D/clinical analysis, accounts, cloud history, durable server storage, cross-device synchronisation, PDF export, hidden-window/tray monitoring, signed installers, auto-update distribution, mobile apps and footprint analysis are outside the course MVP. macOS remains a later native-verification target.

These exclusions describe the minimum course acceptance baseline, not cancellation of wider project tickets. The active YouTrack work includes video/jobs, PostgreSQL/history and agreed desktop/privacy behaviour. The [current team plan](../project-plan.md#8-ten-week-project-plan) records that wider scope and its original due dates. Completing a subset does not close a broader ticket.

## Success criteria and acceptance evidence

These criteria define end-of-course acceptance.

| ID | Verifiable criterion | Evidence |
| --- | --- | --- |
| SC-01 | Documented setup builds and launches Web and Electron in a clean environment with the declared model/runtime versions. | Environment record, build output and screenshots |
| SC-02 | Ten physical-camera Start/Stop cycles complete without an uncaught crash; Stop releases all tracks within 2 seconds. Pause/Resume preserve the session/reference. Denial and disconnect leave usable controls. | Timed Windows scenarios and lifecycle tests |
| SC-03 | Calibration requires at least 15 stable valid observations over 3 seconds. Invalid input produces unavailable measurements/`NO_DATA`; valid fixtures detect changes and recovery. | Calibration, geometry and aspect-ratio tests |
| SC-04 | New starts receive distinct session IDs; Pause/Resume retain the ID. Pauses are excluded from duration counters. Retries reuse creation keys and frozen finish payloads; live frames/landmarks remain local. | API/controller tests and request inspection |
| SC-05 | JPEG/PNG uploads up to 10 MB and 25 decoded megapixels receive quality information and at least two supported 2D measurements when input is valid. Unsupported, corrupt, oversized and insufficient inputs receive clear rejection/unavailability states. | Boundary fixtures, measurement definitions and UI/API results |
| SC-06 | Upload requires consent and explicit submission. File/view/consent/navigation changes invalidate pending responses. A stalled request leaves loading after 30 seconds and permits retry. | Cancellation, stale-response, timeout and browser checks |
| SC-07 | With OS notifications allowed, sustained deviation triggers one reminder. Mute, pause and unknown input suppress it; repeats respect the configured interval. Test settings: duration 10 seconds, interval 60 seconds. | Timing tests and native notification checks |
| SC-08 | At 640 x 480 on declared hardware, a 60-second steady-state run processes at least 5 observations/second with p95 frame-to-feedback latency at most 500 ms; a separate 30-minute run has no uncaught crash. | Timestamped logs, CPU/RAM and dropped/unknown-frame counts |
| SC-09 | A consented pilot uses one development participant and two held-out participants with frozen settings. Results report confusion counts, precision/recall/F1, coverage, unknown-input errors and false transitions. A smaller study is reported as exploratory and does not fulfil the three-person target. | Independent labels, participant/segment counts and baseline results |
| SC-10 | Relevant automated checks pass and another member reproduces the core workflow. Delivered items have owners, evidence and actual review status. | CI, reproduction record and task links |

Calibration, reminder and performance values are engineering settings or targets. Accuracy and health benefits are not inferred from these thresholds.

## Technical baseline and evaluation question

Engineering question: can the bounded workflow provide understandable reference-relative feedback and robust missing-data behaviour while meeting its latency and privacy criteria?

The baseline is the current unsmoothed geometric analyser. A temporally filtered candidate uses the same detector, visibility rules, reference procedure and thresholds. Both receive identical timestamped observations; evaluation compares false transitions and response delay. The [evaluation plan](../evaluation-plan.md) defines the initial labelling and measurement protocol; client instrumentation is part of the remaining work.

## Ten-week plan and effort allocation

The living [ten-week project plan](../project-plan.md#8-ten-week-project-plan) is the single schedule for all three members. It includes concrete work every week, the tracker milestones, handoffs and a consistent effort breakdown. The previous Almat-only weekly table is superseded by that team matrix.

| Member | Planned effort over 10 weeks | Included risk/defect reserve |
| --- | ---: | ---: |
| Almat | 150 h | 12 h |
| Zhanel | 150 h | 12 h |
| Diana | 150 h | 12 h |
| Team | 450 h | 36 h |

These are planning allocations, not retrospective time logs or wages. The confirmed direct cash budget is 0 KZT, using existing devices and a free stack. The [risk model](../project-plan.md#9-quantitative-and-financial-risk-estimates) treats time and possible financial exposure separately. The `pa1` submission tag remains a historical snapshot; this link points to the current working plan.

## Main risks

| Risk | Mitigation |
| --- | --- |
| Occlusion, viewpoint or an unsuitable reference | Quality gating, explicit unknown states and recalibration |
| Excessive scope | Prioritise the confirmed MVP and defer cloud/video/3D distribution features |
| Runtime/version differences | Locked dependencies, local asset hashes and a declared test environment |
| Camera/API races | Lifecycle and stale-response tests, plus physical-camera release checks |
| Blocked or intrusive reminders | OS-permission checks, enable/mute and configurable timing |
