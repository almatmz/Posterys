# Session API feature (Zhanel)

This is the planned home for the live-session API. It is a scaffold only: the current FastAPI app exposes `/health`; session endpoints, authentication and database persistence are not implemented here.

## Planned modules

- `schemas.py` — request/response validation after the session contract is reviewed in `contracts/`.
- `service.py` — session lifecycle rules and summary construction, separate from HTTP handling.
- `router.py` — FastAPI endpoints, included from `app/main.py` only after the contract and behavior are agreed.

Live camera frames and per-frame landmarks stay on the client. The API should receive only the allowed session summary, with persistence and account ownership added when the team agrees on database/auth setup. Keep API schemas aligned with `contracts/types.ts` and fixtures; do not assume a database model exists yet.
