"""Process-local session lifecycle for development. Data is lost on restart."""
from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

from .schemas import SessionCreate, SessionFinish, SessionSummary, SessionSettings


class SessionNotFound(Exception):
    pass


class SessionAlreadyFinished(Exception):
    pass


class SessionRequestConflict(Exception):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class SessionService:
    def __init__(self) -> None:
        self._sessions: dict[str, SessionSummary] = {}
        self._request_ids: dict[str, str] = {}
        self._settings: dict[str, SessionSettings] = {}
        self._lock = Lock()

    def create(self, request: SessionCreate) -> SessionSummary:
        with self._lock:
            if request.clientRequestId is not None and request.clientRequestId in self._request_ids:
                current = self._sessions[self._request_ids[request.clientRequestId]]
                if current.mode != request.mode or current.pipelineVersion != request.pipelineVersion:
                    raise SessionRequestConflict
                return current.model_copy()
            summary = SessionSummary(
                sessionId=str(uuid4()),
                startedAt=utc_now(),
                mode=request.mode,
                pipelineVersion=request.pipelineVersion,
            )
            self._sessions[summary.sessionId] = summary
            self._settings[summary.sessionId] = SessionSettings()
            if request.clientRequestId is not None:
                self._request_ids[request.clientRequestId] = summary.sessionId
            return summary.model_copy()

    def get(self, session_id: str) -> SessionSummary:
        with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFound
            return self._sessions[session_id].model_copy()

    def get_settings(self, session_id: str) -> SessionSettings:
        with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFound
            return self._settings[session_id].model_copy()

    def update_settings(self, session_id: str, settings: SessionSettings) -> SessionSettings:
        with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFound
            if self._sessions[session_id].endedAt is not None:
                raise SessionAlreadyFinished
            self._settings[session_id] = settings.model_copy()
            return settings.model_copy()

    def finish(self, session_id: str, request: SessionFinish) -> SessionSummary:
        with self._lock:
            if session_id not in self._sessions:
                raise SessionNotFound
            current = self._sessions[session_id]
            if current.endedAt is not None:
                if all(getattr(current, key) == value for key, value in request.model_dump().items()):
                    return current.model_copy()
                raise SessionAlreadyFinished
            summary = current.model_copy(update={**request.model_dump(), "endedAt": utc_now()})
            self._sessions[session_id] = summary
            return summary.model_copy()
