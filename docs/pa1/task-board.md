# Posterys Tasks and Contribution

[YouTrack POST](https://wnxsts.youtrack.cloud/projects/POST/issues) is the task source. This read-only snapshot was checked on 20 December 2026: 24 accessible issues, 15 Done and 9 Backlog, with 8 assigned to each member. `belikeotall` is Diana's tracker account. Tracker stages below are reported values, not independent proof of every acceptance criterion. No issue was changed.

## Project work packages

For current delivery, see the [26 December progress review](../mtr/progress.md#current-task-status): 18 Done, 3 Develop and 3 Backlog. The table below remains the historical 20 December snapshot.

| Issue | Task | Assignee | YouTrack stage | Due date |
| --- | --- | --- | --- | --- |
| [POST-1](https://wnxsts.youtrack.cloud/issue/POST-1) | Prepare literature review | Zhanel Samatova | Done | Not set |
| [POST-2](https://wnxsts.youtrack.cloud/issue/POST-2) | Define project scope and software requirements | Almat Muzdybay | Done | Not set |
| [POST-3](https://wnxsts.youtrack.cloud/issue/POST-3) | Conduct user research and derive system requirements | belikeotall | Done | Not set |
| [POST-4](https://wnxsts.youtrack.cloud/issue/POST-4) | Complete the literature review and existing-system analysis | Zhanel Samatova | Done | Not set |
| [POST-5](https://wnxsts.youtrack.cloud/issue/POST-5) | Design the system architecture and justify technology choices | belikeotall | Done | Not set |
| [POST-6](https://wnxsts.youtrack.cloud/issue/POST-6) | Design the main user workflows and interface prototype | Almat Muzdybay | Done | Not set |
| [POST-7](https://wnxsts.youtrack.cloud/issue/POST-7) | Develop the initial camera-based posture analysis prototype | Zhanel Samatova | Done | Not set |
| [POST-8](https://wnxsts.youtrack.cloud/issue/POST-8) | Verify the prototype and document camera behaviour | belikeotall | Done | Not set |
| [POST-9](https://wnxsts.youtrack.cloud/issue/POST-9) | Validate prototype installation and execution on macOS | belikeotall | Done | Not set |
| [POST-10](https://wnxsts.youtrack.cloud/issue/POST-10) | Design the quality, performance and usability evaluation | Almat Muzdybay | Done | Not set |
| [POST-11](https://wnxsts.youtrack.cloud/issue/POST-11) | Organise project delivery and repository traceability | Zhanel Samatova | Done | Not set |
| [POST-12](https://wnxsts.youtrack.cloud/issue/POST-12) | Integrate the predefence report and address supervisor feedback | Almat Muzdybay | Done | Not set |
| [POST-14](https://wnxsts.youtrack.cloud/issue/POST-14) | Build live assessment scaffold | Zhanel Samatova | Done | 16 Dec 2026 |
| [POST-15](https://wnxsts.youtrack.cloud/issue/POST-15) | Build Web/Desktop and camera scaffold | Almat Muzdybay | Done | 16 Dec 2026 |
| [POST-16](https://wnxsts.youtrack.cloud/issue/POST-16) | Build upload/results scaffold | belikeotall | Done | 16 Dec 2026 |
| [POST-17](https://wnxsts.youtrack.cloud/issue/POST-17) | Implement live posture assessment and calibration | Zhanel Samatova | Backlog | 23 Dec 2026 |
| [POST-18](https://wnxsts.youtrack.cloud/issue/POST-18) | Connect camera to live Web/Desktop | Almat Muzdybay | Backlog | 23 Dec 2026 |
| [POST-19](https://wnxsts.youtrack.cloud/issue/POST-19) | Implement frame-quality gate | belikeotall | Backlog | 23 Dec 2026 |
| [POST-20](https://wnxsts.youtrack.cloud/issue/POST-20) | Implement full-body metrics and assessment results | Zhanel Samatova | Backlog | 30 Dec 2026 |
| [POST-21](https://wnxsts.youtrack.cloud/issue/POST-21) | Build media upload flow | Almat Muzdybay | Backlog | 30 Dec 2026 |
| [POST-22](https://wnxsts.youtrack.cloud/issue/POST-22) | Implement secure media-processing service | belikeotall | Backlog | 30 Dec 2026 |
| [POST-23](https://wnxsts.youtrack.cloud/issue/POST-23) | Complete assessment history and insights | Zhanel Samatova | Backlog | 11 Jan 2027 |
| [POST-24](https://wnxsts.youtrack.cloud/issue/POST-24) | Complete desktop release flow | Almat Muzdybay | Backlog | 11 Jan 2027 |
| [POST-25](https://wnxsts.youtrack.cloud/issue/POST-25) | Complete media privacy and reporting | belikeotall | Backlog | 11 Jan 2027 |

The [ten-week team plan](../project-plan.md#8-ten-week-project-plan) preserves these milestone dates and covers every member each week. Work broader than the minimum [course baseline](charter.md) remains active: POST-21/22 include video/jobs, POST-23 persistence/history, POST-24 agreed desktop/tray behaviour and POST-25 access/cleanup. A closed prototype/macOS issue does not prove native compatibility of the later Electron application; cite the actual tested configuration.

## Almat's implementation contribution

| Evidence | Result |
| --- | --- |
| [332e666](https://github.com/almatmz/Posterys/commit/332e666c9e90e4929e6f3379b9bb4b39cba8d88b) · [PR 1](https://github.com/almatmz/Posterys/pull/1) | Shared Web/Desktop scaffold, camera lifecycle, MediaPipe worker, contracts, setup and tests |
| [349e2ac](https://github.com/almatmz/Posterys/commit/349e2acd95c430196349499f9898af8930a4228b) · [PR 5](https://github.com/almatmz/Posterys/pull/5) | Pixel-space geometry, aspect-ratio regression tests and documentation cleanup |
| [e093ed3](https://github.com/almatmz/Posterys/commit/e093ed3f195fa14effa0a9ff408a624ec615a9aa) | Session API/UI integration, calibration lifecycle, retry handling and upload cancellation/timeout fixes |

PR 1 and PR 5 were merged. No submitted human peer review was recorded for either PR at the snapshot date.

## Verification and remaining work

The implementation baseline passed 61 client tests, 9 API tests, 12 legacy tests and 13 browser scenarios, plus the production build and built Electron API smoke checks. [Hosted CI](https://github.com/almatmz/Posterys/actions/runs/49876220064) records the automated verification. Almat also confirmed the camera, calibration and session controls during manual UI checks.

The minimum acceptance baseline still needs connected image measurements, reminders and measured evaluation. The active tracker additionally plans jobs/video sampling, history and media privacy; see the [team plan](../project-plan.md#8-ten-week-project-plan). Existing code may cover part of a Backlog ticket; its full acceptance must be checked before closure.
