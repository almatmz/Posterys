from datetime import datetime
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


def to_camel(name: str) -> str:
    first, *rest = name.split("_")
    return first + "".join(part.title() for part in rest)


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class AssessmentView(StrEnum):
    FRONT = "front"
    SIDE = "side"


class ImageQualityStatus(StrEnum):
    USABLE = "USABLE"
    DEGRADED = "DEGRADED"
    UNUSABLE = "UNUSABLE"


class ImageQualityMetrics(ApiModel):
    width: int = Field(ge=1)
    height: int = Field(ge=1)
    mean_brightness: float = Field(ge=0, le=255)
    contrast_std_dev: float = Field(ge=0)
    edge_std_dev: float = Field(ge=0)


class FrameQuality(ApiModel):
    image_status: ImageQualityStatus
    person_visibility: Literal["NOT_EVALUATED"] = "NOT_EVALUATED"
    visible_landmark_ratio: None = None
    metrics: ImageQualityMetrics
    reasons: list[str] = Field(default_factory=list)


class MediaAssessmentResult(ApiModel):
    schema_version: Literal["0.1.0-draft"] = "0.1.0-draft"
    assessment_id: UUID
    created_at: datetime
    view: AssessmentView
    state: Literal["NO_DATA"] = "NO_DATA"
    quality: FrameQuality
    measurements: list[dict[str, object]] = Field(default_factory=list)
    reasons: list[str] = Field(default_factory=list)
    pipeline_version: str