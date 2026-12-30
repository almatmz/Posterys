"""Validate explicitly submitted derived measurements. Never accepts frames or landmarks."""
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, model_validator

router = APIRouter(prefix="/api/v1/assessments", tags=["Full body"])
MetricKey = Literal[
    "shoulderTilt", "pelvicTilt", "torsoLean", "leftElbow", "rightElbow",
    "leftKnee", "rightKnee", "leftFootPitch", "rightFootPitch",
]
Reason = Literal[
    "POSE_OR_IMAGE_UNAVAILABLE", "FRONT_VIEW_REQUIRED", "SIDE_VIEW_REQUIRED",
    "LANDMARKS_UNAVAILABLE", "DEGENERATE_GEOMETRY",
]
KEYS = {
    "shoulderTilt", "pelvicTilt", "torsoLean", "leftElbow", "rightElbow",
    "leftKnee", "rightKnee", "leftFootPitch", "rightFootPitch",
}


class Measurement(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    key: MetricKey
    value: float | None = Field(ge=-180, le=180)
    unit: Literal["deg"]
    available: bool
    reason: Reason | None

    @model_validator(mode="after")
    def consistent(self):
        if self.available != (self.value is not None) or self.available != (self.reason is None):
            raise ValueError("Availability, value and reason must agree")
        if self.value is not None:
            if self.key in {"leftElbow", "rightElbow", "leftKnee", "rightKnee", "leftFootPitch", "rightFootPitch"} and self.value < 0:
                raise ValueError("Joint angles and foot pitch cannot be negative")
            if self.key in {"leftFootPitch", "rightFootPitch"} and self.value > 90:
                raise ValueError("Foot pitch must be at most 90 degrees")
            if self.key in {"shoulderTilt", "pelvicTilt"} and not -90 <= self.value < 90:
                raise ValueError("Line tilt must be in [-90, 90)")
        return self


class FullBodyResult(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    version: Literal["posterys-full-body-2d/0.1.0"]
    view: Literal["front", "side"]
    timestampMs: float = Field(ge=0)
    status: Literal["AVAILABLE", "PARTIAL", "NO_DATA"]
    measurements: list[Measurement] = Field(min_length=9, max_length=9)

    @model_validator(mode="after")
    def consistent(self):
        if {m.key for m in self.measurements} != KEYS:
            raise ValueError("Each full-body metric must occur once")
        front = {"shoulderTilt", "pelvicTilt", "torsoLean"}
        side = {"leftKnee", "rightKnee", "leftFootPitch", "rightFootPitch"}
        for m in self.measurements:
            if m.available and ((self.view == "front" and m.key in side) or
                                (self.view == "side" and m.key in front)):
                raise ValueError("Metric is unavailable for this view")
        count = sum(m.available for m in self.measurements)
        applicable = len(self.measurements) - sum(
            m.reason in {"FRONT_VIEW_REQUIRED", "SIDE_VIEW_REQUIRED"} for m in self.measurements
        )
        expected = "NO_DATA" if count == 0 else "AVAILABLE" if count == applicable else "PARTIAL"
        if self.status != expected:
            raise ValueError("Status does not match measurements")
        return self


@router.post("/full-body/validate", response_model=FullBodyResult)
def validate_full_body(result: FullBodyResult) -> FullBodyResult:
    """Validate a voluntarily submitted result without storing it."""
    return result
