# PA2 Architecture Views

17 December 2026. These views describe the confirmed course MVP and current implementation boundaries. The original October diagrams in the parent directory remain unchanged. UML sources are editable `.puml` files with one PNG export per view.

Boundary review, 24 December 2026: the diagram sources/exports remain paired and describe the running architecture at a logical level. The [architecture overview](../../docs/architecture-draft.md#architecture-at-a-glance) identifies one FastAPI application with session/media modules, a shared Web/Desktop client and local CV. Component boxes are responsibilities within those applications, not separately deployed microservices; the ephemeral session map is memory, not a durable database.

## Architecture views

| Source                                                     | Export                                    | Purpose, elements and implementation correspondence                                                                                                                          |
| ---------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [context.puml](context.puml)                               | [PNG](exports/context.png)                | User, system boundary, camera and OS; local live/explicit media boundary. FR-01/14; camera service and Electron permissions.                                                 |
| [use-cases.puml](use-cases.puml)                           | [PNG](exports/use-cases.png)              | Camera/calibration/feedback, summary retry and image submission/results; reminders marked planned. CameraPage and AssessmentPage implement the current routes.               |
| [components.puml](components.puml)                         | [PNG](exports/components.png)             | Feature/API responsibilities, aggregate-only sessions and planned image-pose/reminder modules. Each implemented box maps to the architecture's code table.                   |
| [deployment.puml](deployment.puml)                         | [PNG](exports/deployment.png)             | Windows, Chromium/Electron worker, prepared local assets and optional loopback FastAPI; no public/database deployment claim.                                                 |
| [live-session-sequence.puml](live-session-sequence.puml)   | [PNG](exports/live-session-sequence.png)  | Permission before creation, local inference, retained Pause/Resume and frozen Stop summary; old responses stay with old records. Camera/session controllers and AT-01/03/10. |
| [image-request-sequence.puml](image-request-sequence.puml) | [PNG](exports/image-request-sequence.png) | Consent, bounded validation, quality-only baseline, cancellation/timeout and no server rollback guarantee. Image controller/media routes and AT-07/08/09/11.                 |
| [camera-state.puml](camera-state.puml)                     | [PNG](exports/camera-state.png)           | Exact idle/requesting/streaming/paused/error capture states; analysis states are separate. CameraStatus and lifecycle tests.                                                 |
| [domain.puml](domain.puml)                                 | [PNG](exports/domain.png)                 | Pose/measurement/reference/session/image-quality contracts; not an ER schema. Current schemas/fixtures and remaining image measurements.                                     |

Arrows in component/deployment views express logical dependencies/data boundaries, not a precise event trace. Sequence views show scenarios. Planned elements have a planned stereotype/dashed dependency. Database/account/video/tray scope is deferred. Processing/storage alternatives and trade-offs are in [ADR 0002](../../docs/adr/0002-local-live-consented-media.md) and [ADR 0003](../../docs/adr/0003-session-lifecycle-memory.md).

POST-18 camera selection, device removal, temporary mute and frame freshness extend these scenarios without adding a new backend service or changing the capture-state enum. Mute/freshness are separate client conditions, not extra `CameraStatus` values. The image sequence describes request identity/cancellation; current navigation additionally retains completed image results in memory. UI layout is documented by the [UX guide](../../docs/ux/README.md), not by the component view.

## Editing and export

Edit the `.puml` source in a PlantUML editor and export PNG to `exports/` with the same basename. The existing exports were rendered locally with PlantUML 1.2026.10 and Java 17 using Smetana layout. These are documentation tools, not application runtime dependencies. Keep each source and PNG consistent; no repository rendering script is required.

## UX design

The original five mockups and their course interpretation are documented in [docs/ux](../../docs/ux/README.md). No second set of UX images is required. Application screenshots demonstrating the actual PoC remain in `docs/pa2/evidence/` and are distinct from design mockups.
