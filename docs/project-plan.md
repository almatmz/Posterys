# Posterys — Project Plan, Responsibilities and Risks

**Version:** 0.5
**Date:** 26 December 2026 (delivery baseline retained from 20 December)
**Status:** Ten-week team delivery plan with a dated MTR progress and risk review

## 1. Delivery stages

Posterys is the diploma project; course submissions are dated views of its work, not a separate development backlog. The [YouTrack POST board](https://wnxsts.youtrack.cloud/projects/POST/issues) is authoritative for issue identifiers, assignees, stage and due dates. The [historical task snapshot](pa1/task-board.md) records 20 December: 24 accessible issues, 15 Done and 9 Backlog. The [26 December progress review](mtr/progress.md) records 18 Done, 3 Develop and 3 Backlog, with actual Stage history and deadline changes. Neither review modifies YouTrack.

Section 3 preserves the October preparation schedule as history. Section 8 is the current ten-week team plan, covering every member every week. Earlier analysis/prototype work is reused; estimates for those weeks are not retrospective time logs. Actual implemented features and executed tests remain distinct from planned delivery.

The board is named Kanban and its current "First sprint" has no start/finish dates in the 20 December snapshot. This document therefore uses planning weeks and two-week review iterations without changing the tracker or claiming that the board contains a ten-week sprint. The baseline tracker milestones are 16, 23 and 30 December 2026 and 11 January 2027. On 23 December, YouTrack moved POST-17/18/19 to 24 December; they entered Done on 26 December. Section 8 retains the original baseline so the delay remains visible in the progress review. Other course/review deadlines remain those published by the instructor.

Related documents: [requirements](requirements.md), [architecture](architecture-draft.md), [evaluation plan](evaluation-plan.md) and [documentation index](README.md).

## 2. Team responsibilities

All three members contribute to UI, backend/CV integration, tests, review and documentation. An assignee coordinates a complete feature; it does not restrict that person to one technical layer. Diana's tracker account is `belikeotall`.

| Member / group                        | Current feature ownership from YouTrack                                                                                                        | Planned peer reviewer |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Muzdybay Almat Amanzholuly / SE-2413  | POST-15/18/21/24: Web/Desktop camera/runtime, media-upload/video-sampling UI and desktop release/notifications. Earlier work: POST-2/6/10/12.  | Zhanel                |
| Samatova Zhanel Samatovna / SE-2419   | POST-14/17/20/23: live/session/calibration flow, supported metrics and persistent history/statistics API/UI. Earlier work: POST-1/4/7/11.      | Diana                 |
| Diana Sabulla Ziyadullakyzy / SE-2401 | POST-16/19/22/25: upload/quality scaffold, quality gate, asynchronous media service and privacy/cleanup/reporting. Earlier work: POST-3/5/8/9. | Almat                 |

Every weekly estimate includes coordination, feature tests, documentation and peer review. Review roles may rotate; planned reviews are not recorded as completed approvals. The [charter](pa1/charter.md) retains the minimum course acceptance baseline, while section 8 also schedules the broader active tracker work.

**Supervisor:** Nurtas Nadirov. Received feedback supports the ten-week MVP and local-live approach. The [feedback/response record](pa2/README.md#supervisor-feedback-and-response) records the image-processing clarification and the condition to confirm the applicable university ethics procedure and obtain consent before a volunteer pilot.

## 3. Proposed schedule before 24 October

The following October dates are historical internal targets, not current course deadlines or a completed-work log.

| Target date   | Work package                                                                                 | Completion evidence                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 19–20 October | Consolidate requirements, evaluation plan and project plan.                                  | Consistent drafts containing priorities, acceptance criteria, risks and pending checks.                               |
| 20–21 October | Complete architecture explanation and key workflow mockups.                                  | Editable diagrams, readable exports and workflow designs linked to requirements.                                      |
| 21–22 October | Integrate proposal, interview synthesis, literature and comparison materials when available. | Required materials with traceable sources and conclusions; affected requirements updated.                             |
| 22–23 October | Perform deferred prototype checks and collect demonstration evidence.                        | Actual manual outcomes, screenshots and recorded defects; accurate macOS validation status.                           |
| 23 October    | Assemble the Word submission and reconcile documentation.                                    | Consistent names, scope, figures, references and implementation statuses; supervisor feedback included when received. |
| By 24 October | Publish the prepared repository and verify submission access.                                | Accessible repository URL, required project materials and a submission revision/tag matching the report.              |

All members participate. Individual work items receive an owner and reviewer before execution.

Incomplete mandatory materials remain open submission risks. Their actual status must be documented and discussed with the supervisor.

The formal labelled-data benchmark remains planned for later evaluation.

## 4. Later implementation milestones

This table is a high-level product capability map, not a replacement for the dated tracker plan in section 8. Active POST-20–25 work includes media jobs/video sampling, history and agreed desktop/privacy behaviour even where it exceeds the minimum course baseline. Comprehensive 3D, cloud synchronisation, mobile apps and user-facing PDF are not automatically added to those tickets.

| Milestone                              | Deliverable                                                                                                                             | Requirement links                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| P1 — Shared foundations                | API/data contracts, consent flow, remote account access and client structure; account-independent local desktop monitoring.             | FR-10, FR-14; NFR-04, NFR-05               |
| P2 — Integrated seated monitoring      | Camera controls, reference capture, quality checks and foreground feedback in web/desktop clients; target-platform installation checks. | FR-01–FR-04; NFR-01–NFR-03, NFR-06, NFR-07 |
| P3 — Background monitoring             | Desktop tray/menu-bar operation, sampling and configurable native reminders.                                                            | FR-05, FR-06; NFR-03, NFR-04               |
| P4 — Full-body assessment              | Guided live assessment, media uploads, supported measurements and explanations.                                                         | FR-07–FR-09; NFR-03, NFR-05                |
| P5 — History, reporting and evaluation | Consent-controlled records and deletion, statistics, preventive information, PDF reports, benchmark and integrated acceptance tests.    | FR-11–FR-15; NFR-05–NFR-08                 |

## 5. Risk register

These are project planning judgements, not measured failure frequencies. Likelihood labels follow the probabilities in section 9: Low <0.20, Medium 0.20–0.49, High ≥0.50. Impact scores 4–5 are High and 3 is Medium. Each risk has one coordinator; responses can involve all three members.

| ID   | Risk                                                                               | Likelihood / impact | Coordinator | Response                                                                                                                                                            |
| ---- | ---------------------------------------------------------------------------------- | ------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-01 | Lighting, occlusion or framing produces unreliable landmarks.                      | High / High         | Diana       | Use POST-19 quality gates and recovery guidance; validate bad input without stale valid feedback.                                                                   |
| R-02 | An unsuitable reference or camera movement makes feedback misleading.              | Medium / High       | Zhanel      | Use POST-17 reference renewal, stability/gap checks and recalibration guidance.                                                                                     |
| R-03 | Required camera/platform access is unavailable or behaves differently.             | Medium / Medium     | Almat       | Reserve existing/borrowed Windows equipment for POST-18/24; distinguish legacy Mac evidence from untested Electron/macOS.                                           |
| R-04 | Browser/Desktop CV or video integration exceeds the demonstrated scaffold.         | Medium / High       | Almat       | Use POST-15/18/21 integration fixtures, bounded frame scheduling and measured bottleneck checks.                                                                    |
| R-05 | Media/results are handled contrary to consent, ownership or cleanup rules.         | Low / High          | Diana       | Keep all live inference local; verify POST-22/25 explicit uploads, ownership, cleanup and failure cases.                                                            |
| R-06 | Research, contracts or handoffs are late or inconsistent.                          | Medium / Medium     | Zhanel      | Track schema/fixture versions and owner handoffs through POST-11 and the live/media/history features.                                                               |
| R-07 | Scope and integration exceed the available team effort.                            | Medium / High       | Almat       | Track full POST acceptance criteria and critical dependencies; surface overruns and propose explicit re-planning rather than silently changing tracker scope/dates. |
| R-08 | Noisy measurements or a filter cause false feedback or delayed response.           | Medium / High       | Zhanel      | Compare the frozen unsmoothed baseline and candidate on identical inputs; measure false transitions and delay.                                                      |
| R-09 | An unexpected device, licence or service need conflicts with the zero-cash budget. | Medium / Medium     | Almat       | Use own/borrowed devices and free alternatives; omit optional paid dependencies or revisit funding before any paid commitment.                                      |

## 6. Dependencies and open tasks

| Dependency / handoff                                     | Responsible work                                                         | Required output / current status                                                                                                                                                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Research, original mockups and legacy prototype evidence | POST-1–12, all members                                                   | Tracker reports Done. Preserve actual artefacts; audit platform evidence before treating a closed legacy ticket as proof for the new Electron app.                                                                                       |
| Frame, calibration, settings and quality contracts       | POST-17/18/19, Zhanel/Almat/Diana                                        | Integrated in `e02e661`; all three tracker items entered Done on 26 December. Automated checks cover calibration/settings, camera lifecycle and quality recovery; physical/performance evidence remains separate.                        |
| Media job and result contract                            | POST-20/21/22, Zhanel/Almat/Diana                                        | All three are Develop in the 26 December snapshot, due 30 December. Share queued/processing/completed/failed responses, cancellation/cleanup and frame definitions; implementation on other branches is not inferred from tracker state. |
| User identity, ownership and history schema              | POST-23/25, Zhanel/Diana; Almat consumes the contracts                   | Define the trusted user/authorization model before storing results. Add migrations, correct-user retrieval and denied-access cases; current process-memory sessions do not provide these guarantees.                                     |
| Notification/lifecycle integration                       | POST-24 with POST-17/18, Almat/Zhanel                                    | Use fresh analysis, defined Pause/Stop and restricted native notification access. Agree which tray behaviour is in scope; do not infer hidden/tray support from the current scaffold.                                                    |
| Native device access and integrated release              | POST-18/24 with POST-23/25, all members                                  | Use existing/borrowed equipment. Build/demo and initial performance/privacy evidence belong to the 11 January feature milestone; W8–W10 add deeper validation and reproducibility.                                                       |
| Evaluation input and fixed comparison protocol           | Existing POST-10 plan plus verification of POST-17/19/20/24, all members | Freeze input/labels/settings before experiments. The future volunteer pilot is conditional on the applicable AITU procedure and informed consent.                                                                                        |
| Contribution, review and release traceability            | All members, delivery coordination linked to POST-11/12                  | Keep actual commits, test outcomes and review status visible. Course report/tag preparation is recorded separately in the submission index.                                                                                              |

## 7. Work-item and review process

Each assigned work item records:

- Owner and peer reviewer.
- Priority.
- Related requirement.
- Expected output.
- Acceptance criteria.
- Target date.
- Current status.

Keep issue status in YouTrack. The checked snapshot uses Backlog and Done; local planning/review notes do not change a tracker stage. The source descriptions and acceptance criteria remain authoritative.

A prepared document does not imply that the feature it describes has been implemented or tested.

Record actual contributions through individual accounts and review completed changes; a planned reviewer is not evidence of a completed review.

Before closing an implemented feature:

1. Check its acceptance criteria.
2. Run relevant tests.
3. Record actual outcomes and unresolved defects.
4. Update related documentation.
5. Obtain peer review.

Record supervisor comments, the team's response and evidence of any resulting changes.

## 8. Ten-week project plan

### Planning basis and scope

This is one team plan for Posterys, with active work for every member in every week. It reuses the accepted research/prototype baseline in W1–W2 and the scaffold milestone in W3; it is not ten additional weeks starting after the snapshot. Week labels organise the roadmap and do not assert an official course start date or actual dates worked. The original tracker deadlines below are preserved. W8–W10 are planned validation/evaluation/delivery work for which no additional tracker deadlines were supplied.

The previously confirmed [course acceptance baseline](pa1/charter.md#course-mvp-in-scope) remains a minimum subset. It does not cancel the broader POST tickets: POST-21 includes asynchronous jobs and video sampling; POST-22 includes server inference/jobs; POST-23 includes PostgreSQL/history; POST-24 includes agreed desktop/tray behaviour; POST-25 includes access and cleanup. A JPEG-only scaffold does not close those tickets. Full ticket acceptance is expected at its listed milestone; later regression does not silently extend a due date. Scope/date changes, if needed, must be explicit team decisions; no tracker fields are changed by this plan.

### Tracker milestones

| Target in YouTrack | Almat                                                  | Zhanel                                                 | Diana (`belikeotall`)                                  | Snapshot stage |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------ | -------------- |
| 16 Dec 2026        | [POST-15](https://wnxsts.youtrack.cloud/issue/POST-15) | [POST-14](https://wnxsts.youtrack.cloud/issue/POST-14) | [POST-16](https://wnxsts.youtrack.cloud/issue/POST-16) | Done           |
| 23 Dec 2026        | [POST-18](https://wnxsts.youtrack.cloud/issue/POST-18) | [POST-17](https://wnxsts.youtrack.cloud/issue/POST-17) | [POST-19](https://wnxsts.youtrack.cloud/issue/POST-19) | Backlog        |
| 30 Dec 2026        | [POST-21](https://wnxsts.youtrack.cloud/issue/POST-21) | [POST-20](https://wnxsts.youtrack.cloud/issue/POST-20) | [POST-22](https://wnxsts.youtrack.cloud/issue/POST-22) | Backlog        |
| 11 Jan 2027        | [POST-24](https://wnxsts.youtrack.cloud/issue/POST-24) | [POST-23](https://wnxsts.youtrack.cloud/issue/POST-23) | [POST-25](https://wnxsts.youtrack.cloud/issue/POST-25) | Backlog        |

All checked issues have tracker Priority=Normal. Order/dependency decisions in this document do not relabel their tracker priority. Weeks 1–2 reference the already closed POST-1–12 research/design/prototype tasks; the [task snapshot](pa1/task-board.md) lists their actual assignees.

Within each milestone, resolve shared-contract blockers, permission/validation failures and privacy/lifecycle correctness first; then complete the remaining required feature criteria. Optional visual refinements and filtering experiments follow the mandatory acceptance work. This delivery order provides a prioritised working backlog while keeping all recorded YouTrack priorities unchanged.

### Weekly work and outputs

Hours are planning estimates including coding, tests, review and documentation. Each W8–W10 cell includes 4 hours of risk/defect reserve; the reserve is not extra time added afterward. Estimates for reused work are not evidence of hours already spent. W8–W10 issue references identify the features being verified, not a claim that a Done ticket is reopened or that a new issue has been created.

| Week / checkpoint                                | Almat: work and hours                                                                                                       | Zhanel: work and hours                                                                                            | Diana: work and hours                                                                                           | Shared exit evidence                                                                                      |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| W1: Existing research baseline                   | POST-2/6: problem, requirements and initial workflow/mockup design — **12 h**                                               | POST-1/4: literature search, critical review and system comparison — **16 h**                                     | POST-3/5: user-research synthesis, privacy needs and architecture alternatives — **16 h**                       | Scope, source evidence and initial requirements linked.                                                   |
| W2: Existing prototype/design baseline           | POST-10/12, review POST-6: evaluation protocol, report integration and original mockups — **16 h**                          | POST-7/11: Python prototype, repository/process traceability and handoffs — **16 h**                              | POST-8/9: Windows/legacy-macOS verification records and platform limitations — **16 h**                         | Research/prototype artefacts assembled; platform claims tied to actual evidence.                          |
| W3: 16 Dec 2026: POST-14/15/16                   | POST-15: shared Web/Desktop shell, camera service and local MediaPipe runtime — **14 h**                                    | POST-14: live screen, session/settings contract and pose-core handoff — **14 h**                                  | POST-16: upload/results scaffold, validation and frame-quality baseline — **14 h**                              | Runnable scaffold and shared fixtures; tracker milestone is Done.                                         |
| W4: 23 Dec 2026: POST-17/18/19                   | POST-18: device selection where supported, live frame path, permission/disconnect recovery and monitoring layout — **18 h** | POST-17: calibration, settings/session integration, posture rules and feedback — **18 h**                         | POST-19: visibility/coverage/light checks, quality response and UI recovery hints — **18 h**                    | Camera, pose and quality contracts agree; demonstrate live flow and negative cases.                       |
| W5: 30 Dec 2026: POST-20/21/22                   | POST-21: upload progress/cancellation, queued-to-result UI and agreed video-frame sampling — **18 h**                       | POST-20: supported full-body metrics, result API/UI, units and unavailable semantics — **18 h**                   | POST-22: bounded media validation, asynchronous jobs/status API and server inference — **18 h**                 | Real media job connects upload, inference and results; unsupported inputs fail clearly.                   |
| W6: Before the 11 Jan milestone                  | POST-24: desktop settings, reminder service, quiet/pause and agreed tray behaviour — **16 h**                               | POST-23: PostgreSQL migrations, history/statistics API and history UI — **16 h**                                  | POST-25: ownership/access checks, cleanup/deletion and media-quality summary — **16 h**                         | Integrate shared user/ownership, persistence and cleanup semantics; exercise first full demo.             |
| W7: 11 Jan 2027: POST-23/24/25                   | POST-24: native Windows demo/build, notifications, lifecycle errors and visible performance issues — **16 h**               | POST-23: correct-user retrieval, result details, empty history and consistent statistics — **14 h**               | POST-25: cross-user denial, failure/cleanup cases and quality/privacy verification — **14 h**                   | Demonstrate the full acceptance criteria for the milestone; report any unmet items.                       |
| W8: Planned verification after feature milestone | POST-18/24 verification: timed camera cycles, latency/resources, endurance and original-mockup alignment — **14 h**         | POST-17/20/23 verification: geometry/result fixtures and frozen baseline/candidate comparison settings — **14 h** | POST-19/22/25 verification: independent quality/media/privacy cases and pilot data-quality checklist — **12 h** | Versioned test baseline, instrumented runs and frozen evaluation protocol; 4 h reserve/person included.   |
| W9: Planned evaluation                           | Evaluation follow-up: coordinate the consented pilot, capture timestamped observations and log defects — **14 h**           | Evaluation follow-up: first independent labels and baseline/candidate error/delay analysis — **12 h**             | Evaluation follow-up: second blind labels, disagreements and unknown-input/quality analysis — **14 h**          | Participant/segment counts and measured results if pilot conditions are met; 4 h reserve/person included. |
| W10: Planned reproducible delivery               | POST-18/21/24 verification: clean setup, final Web/Desktop demo, instructions and own contribution evidence — **12 h**      | POST-17/20/23 verification: final metric/history consistency, results/limitations and peer review — **12 h**      | POST-19/22/25 verification: final negative/privacy regression, quality report and peer review — **12 h**        | Reproduced workflow, regression evidence and individual defence preparation; 4 h reserve/person included. |
| **Total**                                        | **150 h**                                                                                                                   | **150 h**                                                                                                         | **150 h**                                                                                                       | **450 person-hours, including 36 h shared risk reserve**                                                  |

### Major-task effort estimates

The 150 h per member is a balanced part-time planning capacity (15 h/week on average), not a wage, logged effort or a claim of teammate approval of every estimate. Re-estimate against actual progress each review.

| Work / linked tracker items                                               | Owner         | Planned hours | Target                            |
| ------------------------------------------------------------------------- | ------------- | ------------: | --------------------------------- |
| Research, requirements, UX and evaluation/report baseline: POST-2/6/10/12 | Almat         |            28 | W1–W2, reused baseline            |
| Research, Python prototype and delivery process: POST-1/4/7/11            | Zhanel        |            32 | W1–W2, reused baseline            |
| User research, architecture and prototype verification: POST-3/5/8/9      | Diana         |            32 | W1–W2, reused baseline            |
| Web/Desktop and camera scaffold: POST-15                                  | Almat         |            14 | W3 / 16 Dec                       |
| Live/session scaffold: POST-14                                            | Zhanel        |            14 | W3 / 16 Dec                       |
| Upload/results and quality scaffold: POST-16                              | Diana         |            14 | W3 / 16 Dec                       |
| Camera/live integration: POST-18                                          | Almat         |            18 | W4 / 23 Dec                       |
| Calibration/live assessment: POST-17                                      | Zhanel        |            18 | W4 / 23 Dec                       |
| Quality gate and warnings: POST-19                                        | Diana         |            18 | W4 / 23 Dec                       |
| Asynchronous upload and video sampling: POST-21                           | Almat         |            18 | W5 / 30 Dec                       |
| Supported full-body metrics and result API/UI: POST-20                    | Zhanel        |            18 | W5 / 30 Dec                       |
| Media validation/jobs/server inference: POST-22                           | Diana         |            18 | W5 / 30 Dec                       |
| Desktop release/settings/notifications: POST-24                           | Almat         |            32 | W6–W7 / 11 Jan                    |
| PostgreSQL/history/statistics API/UI: POST-23                             | Zhanel        |            30 | W6–W7 / 11 Jan                    |
| Media access/cleanup/quality reporting: POST-25                           | Diana         |            30 | W6–W7 / 11 Jan                    |
| Native/UI verification, pilot coordination and reproducible delivery      | Almat         |            28 | W8–W10, excluding reserve         |
| Geometry/statistics verification, first labels and CV result analysis     | Zhanel        |            26 | W8–W10, excluding reserve         |
| Quality/privacy verification, second labels and failure analysis          | Diana         |            26 | W8–W10, excluding reserve         |
| Embedded risk/defect reserve                                              | Almat         |            12 | 4 h in each of W8–W10             |
| Embedded risk/defect reserve                                              | Zhanel        |            12 | 4 h in each of W8–W10             |
| Embedded risk/defect reserve                                              | Diana         |            12 | 4 h in each of W8–W10             |
| **Team total**                                                            | **All three** |       **450** | **414 planned work + 36 reserve** |

### Review iterations and milestones

The five two-week iterations provide the sprint/review planning view; they are not new YouTrack sprint records. Feature owners work concurrently in every iteration and review one another's output.

| Iteration | Shared outcome and checkpoint                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| W1–W2     | Research, requirements, original mockups, prototype and evaluation design assembled from existing work.                                                |
| W3–W4     | Scaffold milestone on 16 December, then integrated live/calibration/quality milestone on 23 December.                                                  |
| W5–W6     | Media jobs/metrics/upload milestone on 30 December; integrate persistent history, desktop settings and privacy controls toward the next deadline.      |
| W7–W8     | Full POST-23/24/25 demo/acceptance milestone on 11 January, followed by deeper native/performance/quality verification and frozen experiment settings. |
| W9–W10    | Conditional volunteer evaluation, independent analysis, clean reproduction, final regression and individual demonstration/defence evidence.            |

Before a volunteer pilot, the team will confirm the applicable AITU ethics procedure and obtain informed consent. If those conditions are not met, continue engineering verification and report the pilot as not run; do not substitute synthetic tests for a held-out participant study. Preparation does not create an additional current course-submission application task.

At each review, compare actual progress and full issue acceptance with the estimates, risk reserve and remaining dates. Existing partial code is useful input, not evidence that a Backlog issue is finished. Source contracts/fixtures are shared early so one member is not idle waiting for another layer to be fully implemented.

## 9. Quantitative and financial risk estimates

The cash budget is **0 KZT**: own devices and a free software stack. Student labour is not paid; effort is estimated in hours and is not multiplied by an invented hourly wage. There is no planned licence, cloud-service or hardware purchase. Existing/borrowed equipment and free alternatives are the planned mitigations.

Probabilities, severity and extra hours below are subjective engineering planning estimates, not measured frequencies or logged work. Expected extra effort = probability × extra team-hours if the event occurs. The impact scale is 1 (minor) to 5 (delivery-critical). Risk descriptions, coordinators and responses are in section 5.

| ID   | Probability | Impact | Extra team-hours if realised | Expected extra hours | Planned direct cash impact, KZT | Coordinator |
| ---- | ----------: | -----: | ---------------------------: | -------------------: | ------------------------------: | ----------- |
| R-01 |        0.50 |      4 |                           12 |                  6.0 |                               0 | Diana       |
| R-02 |        0.35 |      4 |                            8 |                  2.8 |                               0 | Zhanel      |
| R-03 |        0.30 |      3 |                            8 |                  2.4 |                               0 | Almat       |
| R-04 |        0.20 |      4 |                            8 |                  1.6 |                               0 | Almat       |
| R-05 |        0.15 |      5 |                           12 |                  1.8 |                               0 | Diana       |
| R-06 |        0.30 |      3 |                            8 |                  2.4 |                               0 | Zhanel      |
| R-07 |        0.35 |      5 |                           16 |                  5.6 |                               0 | Almat       |
| R-08 |        0.40 |      4 |                           10 |                  4.0 |                               0 | Zhanel      |
| R-09 |        0.25 |      3 |                            4 |                  1.0 |                               0 | Almat       |

Expected additional effort is **27.6 person-hours** across the team. The existing **36-hour reserve** (12 h/person) is included in the 450-hour plan; do not add either figure again to the schedule. Simultaneous full time impacts would total **86 hours**, so the reserve does not guarantee coverage of every combination; scope/sequence must be re-planned if actual exposure exceeds available capacity.

The financial baseline is **0 KZT planned spending and 0 KZT planned cash reserve**. R-09 is a genuine budget risk: any unplanned paid dependency would exceed that baseline. Its response is to use a free alternative/borrowed device or revisit funding before a paid commitment, not to assume that the team can spend money. The 0 KZT column reflects that no-spend plan; it does not assert that all possible replacement devices or services are free.

For quantitative financial sensitivity, if a future budget decision introduced an extra purchase cost **C KZT** under the R-09 scenario, the cash overrun would be **C**, and its probability-weighted exposure would be **0.25 × C**. Each 1,000 KZT of such a conditional cost would add 250 KZT expected exposure. This is a unit sensitivity calculation, not a supplier price, purchase proposal, salary or an approved budget. No positive cash-loss estimate is presented as established without an actual expense scenario/quote.

## 10. MTR risk review: 26 December 2026

This review uses application revision `e02e661`, the [executed technical checks](mtr/README.md#automated-verification) and the [read-only tracker/history snapshot](mtr/progress.md). Existing likelihood/impact estimates, coordinators and the 36-hour planned reserve are retained: no empirical risk-frequency or actual reserve-consumption data is available. No risk is marked closed solely because a tracker item is Done.

| Risk / coordinator | Current mitigation evidence and residual risk                                                                                                                               | Next action                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| R-01 / Diana       | POST-19 visibility, coverage, lighting and camera-position checks are integrated; tests cover blocking/recovery. Real-device lighting/occlusion robustness is not measured. | Record representative physical-input cases and false rejection/acceptance results.                             |
| R-02 / Zhanel      | POST-17 calibration stability, reference renewal and unsuitable-input handling are implemented. A stable reference can still be unsuitable; camera movement remains a risk. | Demonstrate recalibration after moving the camera and reference-quality failure cases.                         |
| R-03 / Almat       | POST-18 device selection and interruption handling have browser test coverage. This snapshot adds no new native Electron or macOS validation.                               | Reproduce the camera lifecycle on the agreed Windows target; document other platform coverage separately.      |
| R-04 / Almat       | Local camera-to-inference and session integration pass automated checks. POST-21 video sampling/jobs are still Develop, with no completed path in the inspected revision.   | Agree the POST-20/21/22 frame/job contract; integrate bounded sampling and measure latency/resources.          |
| R-05 / Diana       | Live inference remains local and explicit image upload uses consent. Durable ownership, remote media jobs and cleanup are not completed.                                    | Verify POST-22/25 validation, authorization and cleanup/cancellation failure paths before remote persistence.  |
| R-06 / Zhanel      | POST-17/18/19 contracts and increments are integrated. The next media-result, job and frame-sampling handoffs remain dependencies.                                          | Align types/fixtures and cancellation ownership across POST-20/21/22 before integration.                       |
| R-07 / Almat       | The live increment closed on 26 December: three days after the original target, two after the revised target. Six implementation tasks remain open.                         | Review the three Develop tasks before 30 December; escalate unmet acceptance and re-plan explicitly if needed. |
| R-08 / Zhanel      | EMA smoothing and sensitivity settings are implemented and tested. Independent false-transition and feedback-delay comparisons are not measured.                            | Run the frozen unsmoothed/candidate comparison on identical labelled inputs.                                   |
| R-09 / Almat       | Actual cash spending is 0 KZT against the 0 KZT baseline, as confirmed by Almat. Device access or a paid dependency could still cause an overrun.                           | Continue with existing/borrowed equipment and free dependencies; revisit funding before any paid commitment.   |

The 30 December and 11 January dates remain the delivery targets.
