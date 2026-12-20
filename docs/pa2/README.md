# PA2 Project Plan, Requirements and Design

20 December 2026 | Muzdybay Almat Amanzholuly, SE-2413

This index maps the existing Posterys project materials to the assignment criteria. The working project plan follows actual POST tasks and milestone dates, gives each member work in all ten weeks, and separates the broader project backlog from the minimum course acceptance baseline. No parallel PA2 task namespace is used.

| PA2 criterion                                   | Repository material                                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| SRS, priorities and linked acceptance tests     | [Requirements](../requirements.md), sections 3–8                                                                                            |
| Standards check | [Requirements](../requirements.md#9-standards-check): ISO public-scope/project-practice mapping, national sources and reviewed AITU Regulations. |
| Architecture, concerns and code correspondence  | [Architecture](../architecture-draft.md), especially section 8; [editable diagrams and PNGs](../../diagrams/pa2/README.md)                  |
| At least two justified decisions                | [ADR 0002](../adr/0002-local-live-consented-media.md), [ADR 0003](../adr/0003-session-lifecycle-memory.md)                                  |
| Main UX scenarios                               | [Original mockups and course scenarios](../ux/README.md)                                                                                    |
| Runnable risky-component PoC and tests          | [Evaluation section 11](../evaluation-plan.md#11-current-webdesktop-proof-of-concept); [setup/run instructions](../web-desktop-scaffold.md) |
| Evaluation methodology and fixed baseline       | [Evaluation plan](../evaluation-plan.md), sections 2 and 5–7                                                                                |
| Effort, owners, sprints, dependencies and risks | [Project plan](../project-plan.md), sections 2 and 5–9                                                                                      |
| Contracts                                       | [Draft shared formats](../../contracts/README.md), [implemented OpenAPI](../../contracts/openapi.json)                                      |
| Supervisor feedback and response                | [Recorded feedback/actions](#supervisor-feedback-and-response)                                                                              |
| AI use and key prompts                          | [AI log](../ai-log.md)                                                                                                                      |

## Individual contribution

Almat coordinates the shared client/camera/runtime work and this PA2 documentation update. The December concept and shared research are team inputs; Zhanel/Diana responsibilities remain in the charter. This increment was prepared on `docs/pa2-requirements-design`, based on `210ae32e66e1c60459cf2a92a31fc51f47d3ebe8`. The annotated `pa2` tag identifies the repository submission snapshot. Supervisor feedback and the response are recorded below. The personal Word report is a separate deliverable.

| Existing commit  | Evidence                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `332e666` / PR 1 | Shared Web/Desktop scaffold, camera lifecycle, MediaPipe worker, contracts, setup and tests. |
| `349e2ac` / PR 5 | Pixel-space geometry and aspect-ratio regression fixes.                                      |
| `e093ed3`        | Session/API/reference lifecycle, retry isolation, upload cancellation and timeout fixes.     |
| `210ae32`        | PA1 charter/research/contribution documentation.                                             |

PR 1 and PR 5 were merged; no submitted human review was recorded in the PA1 snapshot. See [full links and task attribution](../pa1/task-board.md). New checks are reported in the [PoC record](../evaluation-plan.md#11-current-webdesktop-proof-of-concept), with simulated/native evidence distinguished. Documentation work does not imply implementation of planned image measurements or reminders.

## Supervisor feedback and response

Supervisor: Nurtas Nadirov.

> I consider the proposed MVP realistic for the ten-week course and approve the local processing approach, as it reduces privacy and network risks. I recommend prioritising the core functions, completing the required tests and documentation, and clarifying whether images are processed locally or remotely. Before conducting the pilot, the team should comply with Kazakhstan’s personal data requirements and confirm the university’s consent and ethics procedures.

| Comment                                                    | Response and repository evidence                                                                                                                                                                                                                                       | Status                                                                                                |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Ten-week MVP is realistic                                  | Retain the confirmed minimum course acceptance baseline. The team plan separately preserves the wider active POST-20–25 work, including jobs/video, history and agreed desktop/privacy behaviour; those tickets are not cancelled by the baseline.                                                                                    | Minimum baseline supported by supervisor; wider tracker scope remains explicit.                                                                        |
| Local processing reduces privacy/network risks             | Keep all live inference on-device; session requests contain aggregate counters. [ADR 0002](../adr/0002-local-live-consented-media.md) explains alternatives and limits.                                                                                                | Design response documented; complete native/offline acceptance remains planned.                       |
| Prioritise core functions                                  | The [team plan](../project-plan.md#8-ten-week-project-plan) preserves tracker dates and orders live/quality, media jobs/results, history/desktop/privacy, then deeper verification/evaluation, with all three members active each week.                                                                                 | Priorities documented; remaining features are not marked complete.                                    |
| Complete required tests and documentation                  | Requirements/cases, architecture/ADRs, estimates/risks, existing mockups and [PoC evidence](../evaluation-plan.md#11-current-webdesktop-proof-of-concept) are linked above. Physical/performance/pilot cases retain their actual pending status.                       | PA2 materials prepared for review; final MVP acceptance is later work.                                |
| Clarify local versus remote image processing               | [Architecture boundary](../architecture-draft.md#local-and-api-processing-boundary): live/sample and selected-image preview are local; consent plus Submit sends JPEG/PNG to the loopback API. The current server returns quality, not connected posture measurements. | Clarification documented against implementation.                                                      |
| Observe Kazakhstan personal-data requirements before pilot | [SRS applicability mapping](../requirements.md#domestic-applicability-and-pilot-preparation) identifies consent, purpose/retention, protection, storage/transfer and operator-notification checks.                                                                     | Applicable basis/action identified; operational preparation remains pre-pilot work.                   |
| Confirm university consent/ethics procedures | [Future pilot condition](../evaluation-plan.md#pre-pilot-data-and-ethics-check): confirm the applicable AITU procedure and obtain informed consent before volunteer work. The supplied Regulations DP-AITU-88, rev. 2 (2021), are identified in SRS source [4]. | Regulation reviewed; actual university route/consent remain future pilot work, not extra PA2 application deliverables. |

## Submission status

Almat reviewed the repository material and authorised its publication to `main` with the annotated `pa2` tag. The tag fixes this submission snapshot; subsequent development continues on new branches. The personal Word report will use this snapshot. Later UI alignment and repository restructuring do not change this package's recorded implemented/pending feature status.

Latest verification: [20 December regression record](../evaluation-plan.md#20-december-2026-regression-check), with 95 passing test cases, production build, local sample inference and native built-Desktop/API smoke. The restricted-host Desktop attempt and successful native rerun are both disclosed there.

Planning update: [weekly team matrix and effort estimates](../project-plan.md#weekly-work-and-outputs) cover Almat, Zhanel and Diana (150 h each). The confirmed cash budget is 0 KZT; the [risk model](../project-plan.md#9-quantitative-and-financial-risk-estimates) uses hours separately and no assumed wage. Tracker assignees, stages and due dates were not changed.
