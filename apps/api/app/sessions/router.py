"""HTTP adapter for the local session scaffold."""
from fastapi import APIRouter, HTTPException

from .schemas import SessionCreate, SessionFinish, SessionSummary, SessionSettings
from .service import (
    SessionAlreadyFinished, SessionNotFound, SessionRequestConflict, SessionService,
)


def create_session_router() -> APIRouter:
    router = APIRouter(prefix="/sessions", tags=["Sessions"])
    service = SessionService()

    @router.post("", response_model=SessionSummary, status_code=201)
    def create_session(request: SessionCreate) -> SessionSummary:
        try:
            return service.create(request)
        except SessionRequestConflict:
            raise HTTPException(status_code=409, detail="Client request ID already used with different settings") from None

    @router.get("/{session_id}", response_model=SessionSummary)
    def get_session(session_id: str) -> SessionSummary:
        try:
            return service.get(session_id)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None

    @router.get("/{session_id}/settings", response_model=SessionSettings)
    def get_settings(session_id: str) -> SessionSettings:
        try:
            return service.get_settings(session_id)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None

    @router.put("/{session_id}/settings", response_model=SessionSettings)
    def update_settings(session_id: str, settings: SessionSettings) -> SessionSettings:
        try:
            return service.update_settings(session_id, settings)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None
        except SessionAlreadyFinished:
            raise HTTPException(status_code=409, detail="Session already finished") from None

    @router.post("/{session_id}/finish", response_model=SessionSummary)
    def finish_session(session_id: str, request: SessionFinish) -> SessionSummary:
        try:
            return service.finish(session_id, request)
        except SessionNotFound:
            raise HTTPException(status_code=404, detail="Session not found") from None
        except SessionAlreadyFinished:
            raise HTTPException(status_code=409, detail="Session already finished") from None

    return router
