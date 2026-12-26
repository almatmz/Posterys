# Posterys Progress Review — 26 December 2026

**Tracker reporting cutoff:** 26 December 2026, 15:35 (UTC+05:00). **Current prototype:** [`020fba5`](https://github.com/almatmz/Posterys/commit/020fba5). Tracker figures retain the original cutoff; the later prototype update does not change that snapshot.

The [YouTrack POST board](https://wnxsts.youtrack.cloud/projects/POST/issues) and its issue activity history were read without modification. The original dates come from the [20 December plan](../project-plan.md#8-ten-week-project-plan); the current dates and transitions come from YouTrack. All dates below use UTC+05:00; a due date is a calendar date, not an inferred time of day.

## Current task status

The complete accessible board has **24 issues: 18 Done, 3 Develop, 3 Backlog**. POST-1–12 remain Done. The table shows the twelve current implementation tasks; each member has six Done, one Develop and one Backlog across the full board.

| Task / owner                                    | Stage at cutoff | Original due | Current due | Entered Done |
| ----------------------------------------------- | --------------- | ------------ | ----------- | ------------ |
| POST-14 live scaffold / Zhanel                  | Done            | 16 Dec       | 16 Dec      | 16 Dec       |
| POST-15 Web/Desktop scaffold / Almat            | Done            | 16 Dec       | 16 Dec      | 15 Dec       |
| POST-16 upload/results scaffold / Diana         | Done            | 16 Dec       | 16 Dec      | 16 Dec       |
| POST-17 calibration/live assessment / Zhanel    | Done            | 23 Dec       | 24 Dec      | 26 Dec       |
| POST-18 camera/live integration / Almat         | Done            | 23 Dec       | 24 Dec      | 26 Dec       |
| POST-19 frame-quality gate / Diana              | Done            | 23 Dec       | 24 Dec      | 26 Dec       |
| POST-20 full-body metrics/results / Zhanel      | Develop         | 30 Dec       | 30 Dec      | —            |
| POST-21 upload/jobs UI/video sampling / Almat   | Develop         | 30 Dec       | 30 Dec      | —            |
| POST-22 secure media-processing service / Diana | Develop         | 30 Dec       | 30 Dec      | —            |
| POST-23 history/insights / Zhanel               | Backlog         | 11 Jan 2027  | 11 Jan 2027 | —            |
| POST-24 desktop release / Almat                 | Backlog         | 11 Jan 2027  | 11 Jan 2027 | —            |
| POST-25 media privacy/reporting / Diana         | Backlog         | 11 Jan 2027  | 11 Jan 2027 | —            |

Tracker Done is the team's recorded workflow state. The [technical checks](README.md#automated-verification) retain the full regression results for `e02e661`: 102 client tests, 13 API tests, 22 browser scenarios and a passing production build. They also record the separate demo-image/inference, quality, Stop and build checks for the change committed as `020fba5`. Physical-device accuracy, latency/endurance and independent clean-machine verification remain open. Develop on another branch does not establish implementation in the inspected `020fba5` application.

## Burndown and delivery rate

![Remaining implementation tasks versus original and revised deadlines](burndown.png)

**Scope and calculation:** twelve fixed tasks, POST-14–25, all created on 11 December. From 12 December onward, remaining tasks = 12 minus tasks whose Stage is Done. The actual line follows the recorded Stage transitions; table values use day-end except for the reporting cutoff on 26 December. None of these tasks was reopened in the inspected history. Future actual values are left blank. The planned steps use milestone due dates, rather than an invented uniform daily burn. The revised plan changes only POST-17–19 from 23 to 24 December, as recorded in their 23 December due-date changes.

| Observation                    | Planned remaining, original baseline | Actual remaining |
| ------------------------------ | -----------------------------------: | ---------------: |
| 12 Dec, start of chart         |                                   12 |               12 |
| 16 Dec, end of day             |                                    9 |                9 |
| 23 Dec, end of day             |                                    6 |                9 |
| 26 Dec, reporting cutoff       |                                    6 |                6 |
| 30 Dec, planned milestone      |                                    3 | Not yet observed |
| 11 Jan 2027, planned milestone |                                    0 | Not yet observed |

**Velocity reporting:** no story-point baseline or dated tracker sprint exists. Use unweighted issue throughput as the delivery-rate measure, not a fabricated points-per-sprint velocity. Count each task once when it enters Done; partial work receives no fractional completion credit.

| Calendar window                      | Team tasks entering Done | Almat's tasks entering Done |
| ------------------------------------ | -----------------------: | --------------------------- |
| 10–16 Dec, complete seven-day window |                        3 | 1: POST-15                  |
| 17–23 Dec, complete seven-day window |                        0 | 0                           |
| 24–26 Dec, incomplete window         |                        3 | 1: POST-18                  |

The two complete windows average **1.5 tasks/week** across the team (3 / 2). The incomplete window is reported separately and is not extrapolated. Unequal task sizes and recorded closure delays limit comparisons and forecasting. These figures cover a selected tracker workstream, **not the percentage of the entire diploma project**. The MTR's minimum-25% working-prototype criterion still needs to be addressed through the demonstrated scope and its place in the full product; no overall completion percentage is asserted here.

## Schedule and cost variance

Schedule variance here means **calendar days from due date to recorded Done date**, with positive values indicating delay. It is not earned-value SV, which requires a value baseline.

| Delivery                     | Observed variance and interpretation                                                                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST-14/15/16 scaffold       | POST-14 and POST-16: 0 days; POST-15: −1 day against the 16 December target.                                                                                                                                                |
| POST-17/18/19 live increment | Each: +3 days against the original 23 December target; +2 against the revised 24 December target. All three entered Done on 26 December. Code commits/merges on 23–24 December are not substituted for these closure dates. |
| Position at cutoff           | Six tasks Done versus six due under either plan. The completed-count gap is 0 tasks now, although the live milestone was late.                                                                                              |
| Remaining milestones         | Three Develop tasks due 30 December; three Backlog tasks due 11 January. No future completion or revised deadline is claimed.                                                                                               |
| Direct cash                  | Planned 0 KZT; actual 0 KZT, confirmed by Almat on 26 December. Cash variance = actual minus planned = **0 KZT**. Own devices and the free stack remain the baseline.                                                       |
| Labour and earned value      | Actual hours were not tracked. Effort variance, earned-value cost/schedule variance, CPI and SPI are unavailable; planned hours and commit counts do not replace time records or an earned-value baseline.                  |

## Next handoffs and residual risks

The [dated risk review](../project-plan.md#10-mtr-risk-review-26-december-2026) updates all nine existing risks without claiming that code alone closes them. No scope reduction, funding change or new deadline is recorded in this review.

For the **30 December media milestone**, the parallel handoffs are: Zhanel's POST-20 metric/result contract and unavailable semantics; Diana's POST-22 supported-media, job-status, cancellation and failure contract; Almat's POST-21 upload progress/status/cancellation UI and frame sampling against those contracts. Agree supported types, sampling timestamps/frame dimensions, job states and cleanup ownership before connecting the implementations. The current synchronous JPEG/PNG quality flow is a reusable starting point, not completion of these jobs/video tasks.

Then integrate POST-23 persistence/history, POST-24 desktop settings/reminders/release and POST-25 access/cleanup/reporting toward 11 January.
