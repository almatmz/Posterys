# Session API (Zhanel)

The local development scaffold supports a process-local session lifecycle. It accepts summaries only. Camera frames and landmarks remain on the client.

- `POST /sessions` accepts `{ "mode": "seated", "pipelineVersion": "example" }` and returns a new `SessionSummary` with HTTP 201.
- `GET /sessions/{sessionId}` returns the current summary or 404.
- `POST /sessions/{sessionId}/finish` accepts `{ "assessedMs": 1200, "unknownMs": 300, "deviationCount": 1 }` and returns the completed summary. Repeating the same finish is safe. Different values after completion return 409.
- Invalid requests return 422 with the shared error shape.

The server assigns the ID and UTC timestamps. The client supplies aggregate counters on finish. The API is intended for local integration only. Sessions disappear on restart and are not shared across workers. Authentication, durable storage, ownership and client session controls remain future work.

The draft wire definitions are in `contracts/types.ts` and `contracts/posterys.schema.json`. Review changes with the team before treating the draft as approved.
