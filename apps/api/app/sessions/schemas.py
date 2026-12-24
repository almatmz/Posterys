"""Wire models for the local, in-memory session scaffold."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SessionModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class SessionCreate(SessionModel):
    mode: Literal["seated", "full_body"]
    pipelineVersion: str = Field(min_length=1)
    clientRequestId: str | None = Field(default=None, min_length=1, max_length=128)


class SessionFinish(SessionModel):
    assessedMs: float = Field(ge=0, strict=True)
    unknownMs: float = Field(ge=0, strict=True)
    deviationCount: int = Field(ge=0, strict=True)


class SessionSummary(SessionModel):
    schemaVersion: Literal["0.1.0-draft"] = "0.1.0-draft"
    sessionId: str = Field(min_length=1)
    startedAt: str
    endedAt: str | None = None
    mode: Literal["seated", "full_body"]
    assessedMs: float = Field(default=0, ge=0)
    unknownMs: float = Field(default=0, ge=0)
    deviationCount: int = Field(default=0, ge=0, strict=True)
    pipelineVersion: str = Field(min_length=1)


class SessionSettings(SessionModel):
    sensitivity: Literal["low", "normal", "high"] = "normal"
