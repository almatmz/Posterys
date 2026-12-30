"""Wire contracts for asynchronous media assessment jobs (POST-21 / POST-22)."""

from __future__ import annotations

import math
import re
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, model_validator

from app.media.contracts import AssessmentView, ImageQualityStatus

MEDIA_JOB_SCHEMA_VERSION = "0.1.0-draft"
SAMPLING_VERSION = "uniform-midpoints-v1"
FRAME_FILENAME_RE = re.compile(r"^frame-[0-9]{3}\.jpg$")
UTC_TIMESTAMP_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$")

MAX_VIDEO_DURATION_MS = 60_000.0
MAX_VIDEO_SOURCE_PIXELS = 3840 * 2160
MAX_VIDEO_FRAMES = 30
MAX_FRAME_LONG_SIDE = 1280


class MediaInputType(StrEnum):
    IMAGE = "image"
    VIDEO = "video"


class MediaJobStatus(StrEnum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


TERMINAL_JOB_STATUSES = frozenset(
    {
        MediaJobStatus.COMPLETED,
        MediaJobStatus.FAILED,
        MediaJobStatus.CANCELLED,
    }
)


class StrictJobModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class MediaSize(StrictJobModel):
    width: StrictInt = Field(ge=1)
    height: StrictInt = Field(ge=1)


class SampledFrameDescriptor(StrictJobModel):
    index: StrictInt = Field(ge=0, le=MAX_VIDEO_FRAMES - 1)
    filename: str = Field(pattern=r"^frame-[0-9]{3}\.jpg$")
    timestampMs: float = Field(ge=0)
    targetTimestampMs: float = Field(gt=0)
    imageSize: MediaSize

    @model_validator(mode="after")
    def validate_finite_numbers(self) -> SampledFrameDescriptor:
        if isinstance(self.timestampMs, bool) or not math.isfinite(self.timestampMs):
            raise ValueError("timestampMs must be a finite number")
        if isinstance(self.targetTimestampMs, bool) or not math.isfinite(self.targetTimestampMs):
            raise ValueError("targetTimestampMs must be a finite number")
        return self


class MediaJobManifest(StrictJobModel):
    schemaVersion: Literal["0.1.0-draft"] = MEDIA_JOB_SCHEMA_VERSION
    clientRequestId: str = Field(min_length=1, max_length=128)
    consentToProcess: StrictBool
    view: AssessmentView
    inputType: MediaInputType
    mimeType: Literal["image/jpeg", "image/png", "video/mp4"]
    sourceSize: MediaSize
    durationMs: float | None = None
    samplingVersion: Literal["uniform-midpoints-v1"] | None = None
    frames: list[SampledFrameDescriptor] | None = None

    @model_validator(mode="after")
    def validate_manifest_invariants(self) -> MediaJobManifest:
        if self.consentToProcess is not True:
            raise ValueError("consentToProcess must be true")

        if self.inputType == MediaInputType.IMAGE:
            if self.mimeType not in {"image/jpeg", "image/png"}:
                raise ValueError("Image jobs require image/jpeg or image/png mimeType")
            if (
                self.durationMs is not None
                or self.samplingVersion is not None
                or self.frames is not None
            ):
                raise ValueError("Image manifests must not include video sampling fields")
        else:
            if self.mimeType != "video/mp4":
                raise ValueError("Video jobs require video/mp4 mimeType")
            if (
                self.durationMs is None
                or isinstance(self.durationMs, bool)
                or not math.isfinite(self.durationMs)
                or self.durationMs <= 0
                or self.durationMs > MAX_VIDEO_DURATION_MS
            ):
                raise ValueError("Video durationMs must be between 0 and 60000 ms")
            if self.samplingVersion != SAMPLING_VERSION:
                raise ValueError("Unsupported video samplingVersion")
            if not self.frames:
                raise ValueError("Video manifests require at least one sampled frame")
            if len(self.frames) > MAX_VIDEO_FRAMES:
                raise ValueError(f"Video manifests support at most {MAX_VIDEO_FRAMES} frames")

        return self


class MediaJobError(StrictJobModel):
    code: str = Field(min_length=1, max_length=128)
    message: str = Field(min_length=1)


class MediaJob(StrictJobModel):
    schemaVersion: Literal["0.1.0-draft"] = MEDIA_JOB_SCHEMA_VERSION
    jobId: str = Field(min_length=1, max_length=128)
    clientRequestId: str = Field(min_length=1, max_length=128)
    inputType: MediaInputType
    view: AssessmentView
    createdAt: str = Field(pattern=UTC_TIMESTAMP_RE.pattern)
    updatedAt: str = Field(pattern=UTC_TIMESTAMP_RE.pattern)
    totalFrames: StrictInt = Field(ge=1, le=MAX_VIDEO_FRAMES)
    processedFrames: StrictInt = Field(ge=0, le=MAX_VIDEO_FRAMES)
    status: MediaJobStatus
    assessmentId: str | None = Field(default=None, min_length=1, max_length=128)
    error: MediaJobError | None = None

    @model_validator(mode="after")
    def validate_state_invariants(self) -> MediaJob:
        if self.inputType == MediaInputType.IMAGE and self.totalFrames != 1:
            raise ValueError("Image jobs must have totalFrames == 1")
        if self.processedFrames > self.totalFrames:
            raise ValueError("processedFrames cannot exceed totalFrames")
        if self.status == MediaJobStatus.QUEUED and self.processedFrames != 0:
            raise ValueError("Queued jobs must have processedFrames == 0")
        if self.status == MediaJobStatus.COMPLETED:
            if self.assessmentId is None:
                raise ValueError("Completed jobs must include assessmentId")
            if self.processedFrames != self.totalFrames:
                raise ValueError("Completed jobs must have processedFrames == totalFrames")
            if self.error is not None:
                raise ValueError("Completed jobs must not include error")
        else:
            if self.assessmentId is not None:
                raise ValueError("Only completed jobs may include assessmentId")
        if self.status == MediaJobStatus.FAILED:
            if self.error is None:
                raise ValueError("Failed jobs must include error")
        else:
            if self.error is not None:
                raise ValueError("Only failed jobs may include error")
        return self


class MediaMeasurement(StrictJobModel):
    key: str = Field(min_length=1)
    unit: str = Field(min_length=1)
    available: StrictBool
    value: float | None = None

    @model_validator(mode="after")
    def validate_availability(self) -> MediaMeasurement:
        if self.available:
            if self.value is None or isinstance(self.value, bool) or not math.isfinite(self.value):
                raise ValueError("Available measurements must have a finite numeric value")
        else:
            if self.value is not None:
                raise ValueError("Unavailable measurements must have value=None")
        return self


class MediaFrameResult(StrictJobModel):
    index: StrictInt = Field(ge=0, le=MAX_VIDEO_FRAMES - 1)
    timestampMs: int | float = Field(ge=0)
    imageSize: MediaSize
    quality: ImageQualityStatus
    measurements: list[MediaMeasurement] = Field(default_factory=list)
    reasons: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_frame_result(self) -> MediaFrameResult:
        seen: set[str] = set()
        for measurement in self.measurements:
            if measurement.key in seen:
                raise ValueError(f"Duplicate measurement key: {measurement.key}")
            seen.add(measurement.key)
        for reason in self.reasons:
            if not reason:
                raise ValueError("Reason codes must be non-empty strings")
        return self


class MediaJobResult(StrictJobModel):
    schemaVersion: Literal["0.1.0-draft"] = MEDIA_JOB_SCHEMA_VERSION
    jobId: str = Field(min_length=1, max_length=128)
    assessmentId: str = Field(min_length=1, max_length=128)
    inputType: MediaInputType
    view: AssessmentView
    createdAt: str = Field(pattern=UTC_TIMESTAMP_RE.pattern)
    pipelineVersion: str = Field(min_length=1)
    frames: list[MediaFrameResult] = Field(min_length=1, max_length=MAX_VIDEO_FRAMES)

    @model_validator(mode="after")
    def validate_result_frames(self) -> MediaJobResult:
        if self.inputType == MediaInputType.IMAGE:
            if len(self.frames) != 1:
                raise ValueError("Image results must contain exactly one frame")
            if self.frames[0].index != 0 or self.frames[0].timestampMs != 0:
                raise ValueError("Image result frame must have index=0 and timestampMs=0")
        return self
