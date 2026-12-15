"""HTTP adapter for the local session scaffold."""
from fastapi import APIRouter, HTTPException

from .schemas import SessionCreate, SessionFinish, SessionSummary
from .service import SessionAlreadyFinished, SessionNotFound, SessionService


def create_session_router() -> APIRouter:
    router = APIRouter(prefix="/sessions", tags=["Sessions"])
    service = SessionService()

    @router.post("", response_model=SessionSummary, status_code=201)
    def create_session(request: SessionCreate) -> SessionSummary:
        return service.create(request)

    @router.get("/{session_id}", response_model=SessionSummary)
    def get_session(session_id: str) -> SessionSummary:
        try:
            return service.get(session_id)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None

    @router.post("/{session_id}/finish", response_model=SessionSummary)
    def finish_session(session_id: str, request: SessionFinish) -> SessionSummary:
        try:
            return service.finish(session_id, request)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None
        except SessionAlreadyFinished:
            raise HTTPException(status_code=409, detail="Session already finished") from None

    return router
