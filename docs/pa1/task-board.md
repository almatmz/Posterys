# Posterys Tasks and Contribution

[YouTrack POST](https://wnxsts.youtrack.cloud/projects/POST/issues) contains the project tasks and assignments. The following snapshot records the course-relevant work on 17 December 2026.

## Course work packages

| Issue | Task | Assignee | YouTrack stage |
| --- | --- | --- | --- |
| [POST-14](https://wnxsts.youtrack.cloud/issue/POST-14) | Build live assessment scaffold | Zhanel Samatova | Done |
| [POST-15](https://wnxsts.youtrack.cloud/issue/POST-15) | Build Web/Desktop and camera scaffold | Almat Muzdybay | Done |
| [POST-16](https://wnxsts.youtrack.cloud/issue/POST-16) | Build upload/results scaffold | belikeotall | Done |
| [POST-17](https://wnxsts.youtrack.cloud/issue/POST-17) | Implement live posture assessment and calibration | Zhanel Samatova | Backlog |
| [POST-18](https://wnxsts.youtrack.cloud/issue/POST-18) | Connect camera to live Web/Desktop | Almat Muzdybay | Backlog |
| [POST-19](https://wnxsts.youtrack.cloud/issue/POST-19) | Implement frame-quality gate | belikeotall | Backlog |
| [POST-20](https://wnxsts.youtrack.cloud/issue/POST-20) | Implement full-body metrics and assessment results | Zhanel Samatova | Backlog |
| [POST-21](https://wnxsts.youtrack.cloud/issue/POST-21) | Build media upload flow | Almat Muzdybay | Backlog |
| [POST-24](https://wnxsts.youtrack.cloud/issue/POST-24) | Complete desktop release flow | Almat Muzdybay | Backlog |

Assignee names match YouTrack. Broader tickets can contain work outside the [course MVP](charter.md), including full-body analysis and distribution. The MVP uses limited front-view measurements and active-desktop reminders.

## Almat's implementation contribution

| Evidence | Result |
| --- | --- |
| [332e666](https://github.com/almatmz/Posterys/commit/332e666c9e90e4929e6f3379b9bb4b39cba8d88b) · [PR 1](https://github.com/almatmz/Posterys/pull/1) | Shared Web/Desktop scaffold, camera lifecycle, MediaPipe worker, contracts, setup and tests |
| [349e2ac](https://github.com/almatmz/Posterys/commit/349e2acd95c430196349499f9898af8930a4228b) · [PR 5](https://github.com/almatmz/Posterys/pull/5) | Pixel-space geometry, aspect-ratio regression tests and documentation cleanup |
| [e093ed3](https://github.com/almatmz/Posterys/commit/e093ed3f195fa14effa0a9ff408a624ec615a9aa) | Session API/UI integration, calibration lifecycle, retry handling and upload cancellation/timeout fixes |

PR 1 and PR 5 were merged. No submitted human peer review was recorded for either PR at the snapshot date.

## Verification and remaining work

The implementation baseline passed 61 client tests, 9 API tests, 12 legacy tests and 13 browser scenarios, plus the production build and built Electron API smoke checks. [Hosted CI](https://github.com/almatmz/Posterys/actions/runs/49876220064) records the automated verification. Almat also confirmed the camera, calibration and session controls during manual UI checks.

Remaining MVP work covers image posture measurements, desktop reminders, timed physical-camera scenarios and performance/labelled evaluation. Acceptance criteria and planned effort are in the [charter](charter.md#success-criteria-and-acceptance-evidence).
