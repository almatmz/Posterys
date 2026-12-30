# Posterys documentation

The [current team delivery plan](project-plan.md#8-ten-week-project-plan) follows YouTrack POST tasks, covers all three members every week and separates effort from the confirmed 0 KZT cash budget. Assignment materials below reuse these project artefacts.

## Current application

Start with the [project overview and quick start](../README.md#run-the-current-application). The guides below describe the current application; PA1/PA2 sections retain their dated assignment evidence.

[POST-21 media upload](POST-21/README.md) describes the image/video job client, local MP4 sampling, consent, runtime limits, POST-20/22 integration and real API verification commands.

[MTR prototype evidence](mtr/README.md) records the 26 December technical snapshot, demonstration protocol, test results and Almat's contribution. The [progress review](mtr/progress.md) adds the dated tracker status, burndown, delivery rate and schedule/cash variance; the project plan records the updated risks. The final individual submission remains a separate step.

| Guide                                                                                                                                                      | Contents                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Web/Desktop setup](web-desktop-scaffold.md)                                                                                                               | Prerequisites, API/Web/Desktop commands, configuration and automated checks                          |
| [Camera integration and interface](web-desktop-scaffold.md#post-18-camera-integration-and-interface)                                                       | Device lifecycle, local frame contract, mockup-based screens and manual checks                       |
| [Architecture](architecture-draft.md#architecture-at-a-glance) and [contracts](../contracts/README.md)                                                     | Current client/modular-backend structure, processing boundaries, planned extensions and data formats |
| [Live assessment](POST-14/README.md), [calibration](POST-17/README.md), [image assessment](POST-16/README.md), and [frame-quality gate](POST-19/README.md) | Calibration/session flow, consent, frame-quality checks, recovery hints and current limitations      |
| [Legacy Python prototype](../legacy/python-prototype/README.md)                                                                                            | Separate Python 3.10 setup, configuration and prototype tests                                        |

## PA2 requirements and design

[PA2 overview](pa2/README.md) · [Requirements and cases](requirements.md) · [Architecture](architecture-draft.md) · [Plan and risks](project-plan.md) · [Evaluation and current PoC](evaluation-plan.md) · [Course diagrams](../diagrams/pa2/README.md)

The four main documents retain their original structure, with course scope/status updates and targeted PA2 sections. All live inference stays local; selected images are submitted only with consent. Original diagrams and the five broader-product mockups are preserved. The [received supervisor feedback](pa2/README.md#supervisor-feedback-and-response) and its responses are recorded in PA2; the pilot data/ethics procedure is still a pre-collection task.

## PA1 project material

[PA1 overview](pa1/README.md) · [Charter and MVP](pa1/charter.md) · [Shared research](pa1/shared-research.md) · [Tasks and contribution](pa1/task-board.md) · [AI log](ai-log.md)

> **Previous-stage documentation.** The research, plan and Python-prototype status below are retained from October 2026. For the current POST-15 stage, see [Web/Desktop setup](web-desktop-scaffold.md), [the architecture decision](adr/0001-web-desktop-scaffold.md), [draft integration contracts](../contracts/README.md) and [the preserved-material index](archive/README.md). For the POST-16 image-upload increment, see [Media upload and results](POST-16/README.md). All original diagrams and exports remain in `diagrams/`.

Historical report updated: 19 October 2026. PA1 repository bundle prepared: 17 December 2026.

## Main project report

[Open the consolidated project report in Google Docs](https://docs.google.com/document/d/1ozC7s9Gv_CD32tUh_pMsK2LaQbnglrGmf8uyfv52y80/edit)

The consolidated report contains:

- Project proposal, objectives and scope.
- User research and relevance evidence.
- Literature review and publication analysis.
- Existing-system and technology comparisons.
- Functional and non-functional requirements.
- Architecture and diagrams.
- Prototype description and UX mockups.
- Verification and evaluation plan.
- Responsibilities, milestones and risks.
- Supervisor feedback section, awaiting review.

The linked report contains the October 2026 predefence material. The current course scope and research are in the [charter](pa1/charter.md) and [shared review](pa1/shared-research.md).

## Repository documentation

| Material                    | Location                                                | Status                                                                              |
| --------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Architecture                | [Architecture draft](architecture-draft.md)             | Product structure retained; current client/API mapped in section 8.                 |
| Requirements                | [Requirements and acceptance criteria](requirements.md) | Original IDs plus course priorities, linked cases and Standards check.              |
| Functional prototype        | [Prototype description](prorotype-notes.md)             | Describes the earlier local Python webcam application and its limitations.          |
| Verification and evaluation | [Evaluation plan](evaluation-plan.md)                   | Defines planned checks, metrics, measurement conditions and comparison baseline.    |
| UX design                   | [Mockups and scenario mapping](ux/README.md)            | Five original designs plus current course scenarios; usability evaluation pending.  |
| POST-16 media assessment    | [Upload and results scaffold](POST-16/README.md)        | Initial JPEG/PNG upload flow, API contract and experimental image-quality baseline. |

## UX mockups

The image files are stored in `docs/ux/mockups/`.

| File                                                                          | Scenario                          | Report location         |
| ----------------------------------------------------------------------------- | --------------------------------- | ----------------------- |
| [01-web-monitoring.png](ux/mockups/01-web-monitoring.png)                     | Seated monitoring                 | Section 8.2.1, Figure 4 |
| [02-web-media-analysis.png](ux/mockups/02-web-media-analysis.png)             | Full-body assessment              | Section 8.2.2, Figure 5 |
| [03-web-results.png](ux/mockups/03-web-results.png)                           | Assessment results                | Section 8.2.3, Figure 6 |
| [04-desktop-background.png](ux/mockups/04-desktop-background.png)             | Desktop background monitoring     | Section 8.2.4, Figure 7 |
| [05-desktop-history-reminder.png](ux/mockups/05-desktop-history-reminder.png) | Reminders, history and statistics | Section 8.2.5, Figure 8 |

The mockups illustrate planned interactions. Displayed measurements, times and statistics are examples, not experimental results.

Requirement mapping and scenario descriptions are provided in [ux/README.md](ux/README.md).

## October prototype status (historical)

| Category               | Current status                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Implemented            | Local Python webcam prototype with reference capture, head/shoulder feedback, tracking-quality states and exit controls.      |
| Reported verification  | Successful Windows operation and nine passing synthetic core tests reported by the team.                                      |
| Designed               | Five static web/desktop mockups and a draft target architecture.                                                              |
| Planned implementation | Integrated web/desktop clients, API, database, full-body assessment, background reminders, persistent history and PDF export. |
| Pending evaluation     | Recorded manual camera checks, usability walkthroughs, native macOS validation and accuracy/performance measurements.         |

GOOD POSTURE means that supported measurements are within the thresholds of a user-selected reference. It does not establish that the reference position is medically healthy.

The prototype does not directly measure muscle tension or establish clinical effectiveness.
