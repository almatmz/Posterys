# Posterys UX mockups

The five original static UI mockups are the visual baseline for the Web/Desktop interface. POST-18 applies their layout, colours, navigation and cards across Monitor, Photo / video, Results, Sessions and Settings. The original image files remain unchanged.
Displayed measurements and statistics are illustrative.
These images do not demonstrate implemented functionality or passed tests.

| ID    | Screen                            | Requirements                       |
| ----- | --------------------------------- | ---------------------------------- |
| UX-01 | Seated monitoring                 | FR-01–FR-04, FR-14; NFR-06         |
| UX-02 | Full-body assessment              | FR-07, FR-08, FR-14                |
| UX-03 | Assessment results                | FR-09, FR-13, FR-15; NFR-08        |
| UX-04 | Desktop background monitoring     | FR-05, FR-06; NFR-04, NFR-06       |
| UX-05 | Reminders, history and statistics | FR-06, FR-11, FR-13, FR-15; NFR-08 |

## UX-01 — Seated monitoring

![Seated monitoring](mockups/01-web-monitoring.png)

## UX-02 — Full-body assessment

![Full-body assessment](mockups/02-web-media-analysis.png)

## UX-03 — Assessment results

![Assessment results](mockups/03-web-results.png)

## UX-04 — Desktop background monitoring

![Desktop background monitoring](mockups/04-desktop-background.png)

## UX-05 — Reminders, history and statistics

![Reminders and history](mockups/05-desktop-history-reminder.png)

## Current course scenarios

23 December 2026. The five original mockups above are the visual design baseline. Their broader-product controls are interpreted using the confirmed [course scope](../requirements.md#6-current-implementation-coverage-and-course-scope). The client now follows those layouts, with camera selection and error/recovery states added. Unimplemented actions are disabled and explained; mockup values are illustrations, never copied into runtime results.

| Scenario / existing mockup                                                                                                    | Course flow                                                                                                                                                                                     | Failure or unavailable state                                                                                                                                                                                         | Requirements / cases           |
| ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| UX-P2-01 / [UX-01 monitoring](mockups/01-web-monitoring.png)                                                                  | Start and permit camera access; capture a stable reference; show local landmarks and reference-relative measurements; Pause/Resume or Stop. Session panel shows API synchronisation separately. | Before calibration or with unreliable landmarks: no valid assessment. Explain camera/model failures. API failure leaves local inference usable. Pause retains stream/reference; Stop releases and resets them.       | FR-01/02/03/04/16; AT-01–05/10 |
| UX-P2-02 / [UX-02 media selection](mockups/02-web-media-analysis.png)                                                         | Select JPEG/PNG, choose view, inspect local preview, explicitly consent and Submit to the API. Enforce 10 MiB and 25 megapixels; planned supported measurements use a front view.               | Explain unsupported, oversized or corrupted files. File/view/consent/navigation changes invalidate pending work. Missing/side-view measurements stay unavailable.                                                    | FR-08/14/17; AT-07/09/11       |
| UX-P2-03 / [UX-03 results](mockups/03-web-results.png)                                                                        | Show quality, reasons, image dimensions, pipeline and available measurement units. The next image increment supplies shoulder-line angle and head offset/shoulder span.                         | The current server returns NO_DATA/NOT_EVALUATED for posture/person visibility. Do not display the mockup's sample values as calculated results. Errors and the 30-second timeout permit retry without stale output. | FR-09/17, NFR-08; AT-08/11     |
| UX-P2-04 / [UX-04 settings](mockups/04-desktop-background.png), [UX-05 notification](mockups/05-desktop-history-reminder.png) | Planned course subset: active-desktop enable/mute, deviation duration T and repeat interval C; explain notification availability. Test settings are T=10 s and C=60 s.                          | Brief deviation, unknown input, Pause, mute and Stop suppress reminders. Explain OS denial. Hidden/tray operation is outside this course slice.                                                                      | FR-06, NFR-06; AT-06/17        |

## Scope adaptations for implementation

The adaptations below describe the minimum acceptance baseline and current scaffold. Wider video/jobs, history and agreed desktop/privacy work remains scheduled under POST-21–25 in the [team plan](../project-plan.md#8-ten-week-project-plan); these features are not cancelled by the baseline.

- The interface uses the mockups' light background, white cards, teal actions and red Stop control. Monitor is the default route (`#camera`, with `#home` retained as an alias). Photo / video uses `#assessment`, image results `#results`, current-session summaries `#history` and settings `#settings`. Results and Sessions are separate views under the Results navigation item.
- The shared layout is capped at 1280 px rather than growing text and cards on large displays. Camera selection and Start/Pause/Stop sit directly below the bounded video preview. Short guidance stays visible; calibration, result and background explanations expand on request. Mobile controls retain at least 44 px height.
- All live camera inference stays local, including future full-body live. In UX-02, the server-processing notice applies only to an explicitly submitted file. Selecting a file and its person-visibility preview do not upload it. The development API runs on loopback; server-side processing does not imply a deployed cloud service.
- The UX-02 MP4, back-view, storage-history and live full-body options are deferred. JPEG/PNG limits are now defined; full-body distance guidance does not replace the course's visible face/shoulder requirements. Final image measurements require a usable front view.
- UX-03 hip/knee metrics, Save/Delete and PDF, and UX-05 saved history, are broader-product proposals. Course results show only supported values and explicit unavailable reasons. A projected image angle is not a medical diagnosis or a change from a personal reference.
- UX-04's hidden-window sampling and camera-release-on-Pause description belongs to the deferred background design. Current foreground Pause disables tracks/inference but retains camera allocation, session and reference; Stop releases tracks. Active-desktop reminders are planned and are not yet implemented.
- GOOD POSTURE is retained with the explanation "Within the reference range". It appears only with fresh valid camera data and a completed reference. Camera off, calibration, Pause, interruption and NO_DATA have separate neutral states. Measurements show signed changes from the reference, using the existing angle-wrap rule and threshold constants; missing values show a dash.

## Walkthrough acceptance

Check readable text alongside colour, keyboard focus/tab order, mouse controls and a 390 px viewport without horizontal page overflow. Pause/Stop must be reachable within two actions during monitoring. Cover empty, loading, denied, unavailable, timeout and completed states. Do not present example geometry or a user-selected reference as a health score.

Implementation: `apps/client/src/pages/CameraPage.tsx`, `AssessmentPage.tsx`, `ResultsPage.tsx`, `HistoryPage.tsx`, `SettingsPage.tsx` and their camera/session/media modules. The media provider retains a completed result while navigating; pending work still cancels on departure. Sessions show actual current counters, not invented daily history or a fabricated good/deviation time split. Reminder/background/PDF/history controls remain unavailable. Physical-camera and usability acceptance still require a recorded walkthrough. The [supervisor feedback](../pa2/README.md#supervisor-feedback-and-response) supports the MVP/local approach; it is not a completed usability test.
