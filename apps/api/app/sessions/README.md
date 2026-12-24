# Session API (Zhanel)

The local development scaffold supports a process-local session lifecycle. It accepts summaries only. Camera frames and landmarks remain on the client.

- `POST /sessions` accepts `{ "mode": "seated", "pipelineVersion": "example" }` and returns a new `SessionSummary` with HTTP 201.
- The optional `clientRequestId` is a nonempty string up to 128 characters (or null). The client generates one UUID per local session. Repeating a non-null key with the same mode and pipeline returns the existing summary with HTTP 201, including after finish. Reusing it with different settings returns 409. Missing/null keys create independent sessions. The key is scoped to the current API process, without authentication or ownership checks.
- `GET /sessions/{sessionId}` returns the current summary or 404.
- `POST /sessions/{sessionId}/finish` accepts `{ "assessedMs": 1200, "unknownMs": 300, "deviationCount": 1 }` and returns the completed summary. Repeating the same finish is safe. Different values after completion return 409.
- Invalid requests return 422 with the shared error shape.

The server assigns the ID and UTC timestamps. The client supplies aggregate counters on finish. Camera lab now connects Start/Stop to these endpoints. Pause/Resume keep the same ID and do not call finish. Only finish submits counters; GET does not stream live client totals. Assessed and unknown durations exclude pauses; deviation count means episodes. See `docs/POST-14/README.md` for timing and freshness rules.

The API is intended for local integration only. Sessions and request keys disappear on restart and are not shared across workers. Authentication, durable storage and ownership remain future work. A delayed creation is completed with the original frozen summary after Stop; retries use the same request key and finish payload. The client retains pending summaries only during the current app run.

The draft wire definitions are in `contracts/types.ts` and `contracts/posterys.schema.json`. Review changes with the team before treating the draft as approved.

## POST-17 settings

`GET /sessions/{sessionId}/settings` returns `{"sensitivity":"normal"}` initially. `PUT` to the same path accepts `low`, `normal` or `high` in the `sensitivity` field. Unknown sessions return 404, invalid payloads 422 and updates after finish 409. Settings are process-local and never include frames.
