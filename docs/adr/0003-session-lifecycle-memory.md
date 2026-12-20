# ADR 0003 Ephemeral sessions and deterministic lifecycle

Date: 17 December 2026 | Status: implemented course baseline; human review not recorded

## Context and forces

FR-01/02/16/17 require predictable Start/Stop, retained Pause/Resume state and safe asynchronous requests. The MVP has no accounts or durable history, but the UI must handle offline creation, Stop before a response and a newer session starting while an old summary is pending. S3 technical-concept database/routes are proposals; the current API/fixtures are the integration baseline.

## Alternatives

| Storage | Benefits | Trade-off for this MVP |
| --- | --- | --- |
| Process memory | No database setup/migration; fast deterministic local tests | Restart loses records/keys; one process only; no identity/ownership or durable history. |
| SQLite | Durable single-user records with a small local footprint | Adds migrations, cleanup/consent and record lifecycle not required for ephemeral sessions. |
| PostgreSQL | Suitable for later shared relational accounts/history | Adds service/deployment/auth/retention work and exceeds the confirmed course scope. |

## Decision and invariants

Keep one process-memory session service for local integration. It is not a public multi-user persistence service. Preserve the implemented `/sessions` routes, millisecond counters and draft schemas; do not rename them to proposed future routes/seconds without an explicit migration.

1. Create only after successful camera start; denied access creates no session. Generate one clientRequestId per local session. Matching repeated key/settings returns the same server record, including after completion; changed settings return 409. Missing keys create independently.
2. Pause/Resume retain ID and completed reference; Pause disables tracks/inference, excludes paused time and breaks a deviation episode. It retains camera allocation, unlike Stop.
3. A new Start after Stop uses a new key and resets reference. Recalibration invalidates old measurements. Freshness is 1,000 ms; stale/invalid analysis counts as unknown, not an old valid posture.
4. Stop releases camera tracks locally before network confirmation. Freeze the finish payload once; retries use exactly that payload. Matching repeated finish succeeds; changed finished counters return 409.
5. An old asynchronous create/finish remains attached to its original local record and cannot overwrite the current session. Pending stopped summaries survive navigation within the same client run; reload/exit loses them.

For uploads, combine AbortController with request identity and post-JSON cancellation checks. Cancellation alone is insufficient when a fetch implementation or already received response ignores abort. A 30-second timeout leaves loading and permits retry. This is a UI lifecycle guarantee, not a server rollback guarantee.

## Consequences and validation

The model keeps reference/lifecycle correctness testable without a database. API failures remain explicit; no saved-history guarantee is shown. The server timestamps describe request receipt/completion and can include pauses/network delay, so they are not substituted for client assessed/unknown counters.

AT-01/03/10/11 cover these invariants through camera/session/upload unit tests, real local API session tests and browser lifecycle scenarios. Code paths are `features/camera/`, `features/session/`, `features/media/` and `app/sessions/`. The live sequence, camera state and domain views show the correspondence.

Revisit when durable history, multiple API workers, ownership, account authentication or recovery across app exit becomes a requirement. That increment must define migrations, retained data, deletion/consent and access control first.

The active POST-23 history task is the planned persistence increment. This ADR describes the current scaffold; it does not cancel that task. Any migration must preserve existing session semantics or explicitly version changed contracts, and add identity/ownership and deletion checks with POST-25.
