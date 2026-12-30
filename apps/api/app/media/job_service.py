"""Asynchronous media job queue, worker execution, idempotency, and temp-file cleanup."""

from __future__ import annotations

import logging
import os
import shutil
import tempfile
import time
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from threading import Event, Lock
from uuid import uuid4

from app.media.inference import InferenceRuntimeError, MediaInferenceEngine
from app.media.job_contracts import (
    MEDIA_JOB_SCHEMA_VERSION,
    TERMINAL_JOB_STATUSES,
    MediaFrameResult,
    MediaInputType,
    MediaJob,
    MediaJobError,
    MediaJobResult,
    MediaJobStatus,
    MediaSize,
)
from app.media.job_validation import ValidatedJobSubmission

logger = logging.getLogger(__name__)

DEFAULT_MAX_WORKERS = 2
DEFAULT_MAX_ACTIVE_JOBS = 16
DEFAULT_MAX_RETAINED_JOBS = 200
DEFAULT_JOB_TTL_SECONDS = 3600.0


class JobServiceError(Exception):
    def __init__(self, status_code: int, code: str, message: str, retry_after: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.retry_after = retry_after


class JobNotFoundError(JobServiceError):
    def __init__(self) -> None:
        super().__init__(
            404,
            "JOB_NOT_FOUND",
            "This assessment job does not exist or has expired.",
        )


class JobNotCompletedError(JobServiceError):
    def __init__(self, status: MediaJobStatus) -> None:
        super().__init__(
            409,
            "JOB_NOT_COMPLETED",
            f"Assessment result is not available while job status is '{status.value}'.",
        )


class RequestKeyConflictError(JobServiceError):
    def __init__(self) -> None:
        super().__init__(
            409,
            "REQUEST_KEY_CONFLICT",
            "This clientRequestId was already used for a different manifest or media payload.",
        )


class TooManyJobsError(JobServiceError):
    def __init__(self, retry_after: int = 5) -> None:
        super().__init__(
            429,
            "TOO_MANY_JOBS",
            "The processing service is at capacity. Wait briefly and retry.",
            retry_after=retry_after,
        )


class ServiceUnavailableError(JobServiceError):
    def __init__(self) -> None:
        super().__init__(
            503,
            "SERVICE_UNAVAILABLE",
            "The media processing service is shutting down and cannot accept new jobs.",
        )


def utc_now_ms() -> str:
    return (
        datetime.now(timezone.utc)
        .isoformat(timespec="milliseconds")
        .replace("+00:00", "Z")
    )


def _monotonic_utc(previous: str) -> str:
    now = utc_now_ms()
    return now if now >= previous else previous


@dataclass(frozen=True)
class _StoredFrameSpec:
    index: int
    timestamp_ms: float
    image_size: MediaSize
    file_path: Path


@dataclass
class _JobRecord:
    job: MediaJob
    fingerprint: str
    frame_specs: tuple[_StoredFrameSpec, ...]
    apply_exif_orientation: bool
    cancel_event: Event
    temp_dir: Path | None
    created_monotonic: float
    completed_monotonic: float | None = None
    result: MediaJobResult | None = None
    future: Future[None] | None = None


def _env_int(name: str, default: int, minimum: int = 1) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
        return max(minimum, value)
    except ValueError:
        return default


def _env_float(name: str, default: float, minimum: float = 1.0) -> float:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
        return max(minimum, value)
    except ValueError:
        return default


class MediaJobService:
    """Process-local asynchronous job coordinator with bounded workers and temp-file cleanup."""

    def __init__(
        self,
        *,
        inference_engine: MediaInferenceEngine | None = None,
        max_workers: int | None = None,
        max_active_jobs: int | None = None,
        max_retained_jobs: int | None = None,
        job_ttl_seconds: float | None = None,
        work_dir: Path | None = None,
        monotonic_clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._inference = inference_engine or MediaInferenceEngine()
        self._max_workers = max_workers or _env_int("POSTERYS_MEDIA_WORKERS", DEFAULT_MAX_WORKERS)
        self._max_active_jobs = max_active_jobs or _env_int(
            "POSTERYS_MEDIA_MAX_ACTIVE_JOBS", DEFAULT_MAX_ACTIVE_JOBS
        )
        self._max_retained_jobs = max_retained_jobs or _env_int(
            "POSTERYS_MEDIA_MAX_RETAINED_JOBS", DEFAULT_MAX_RETAINED_JOBS
        )
        self._job_ttl_seconds = (
            job_ttl_seconds
            if job_ttl_seconds is not None
            else _env_float("POSTERYS_MEDIA_JOB_TTL_SECONDS", DEFAULT_JOB_TTL_SECONDS)
        )
        env_work_dir = os.environ.get("POSTERYS_MEDIA_WORK_DIR", "").strip()
        self._work_dir = work_dir or (Path(env_work_dir) if env_work_dir else None)
        if self._work_dir is not None:
            self._work_dir.mkdir(parents=True, exist_ok=True)
        self._clock = monotonic_clock

        self._lock = Lock()
        self._jobs: dict[str, _JobRecord] = {}
        self._request_keys: dict[str, str] = {}
        self._closed = False
        self._executor = ThreadPoolExecutor(
            max_workers=self._max_workers,
            thread_name_prefix="posterys-media-worker",
        )

    def _cleanup_dir(self, path: Path | None) -> None:
        if path is not None:
            shutil.rmtree(path, ignore_errors=True)

    def _prune_locked(self) -> None:
        now = self._clock()
        expired_ids = [
            job_id
            for job_id, record in self._jobs.items()
            if record.job.status in TERMINAL_JOB_STATUSES
            and record.completed_monotonic is not None
            and (now - record.completed_monotonic) >= self._job_ttl_seconds
        ]
        for job_id in expired_ids:
            self._evict_locked(job_id)

        terminal_records = [
            (record.completed_monotonic or record.created_monotonic, job_id)
            for job_id, record in self._jobs.items()
            if record.job.status in TERMINAL_JOB_STATUSES
        ]
        if len(terminal_records) > self._max_retained_jobs:
            terminal_records.sort()
            excess = len(terminal_records) - self._max_retained_jobs
            for _, job_id in terminal_records[:excess]:
                self._evict_locked(job_id)

    def _evict_locked(self, job_id: str) -> None:
        record = self._jobs.pop(job_id, None)
        if record is None:
            return
        if self._request_keys.get(record.job.clientRequestId) == job_id:
            self._request_keys.pop(record.job.clientRequestId, None)
        temp_dir = record.temp_dir
        record.temp_dir = None
        self._cleanup_dir(temp_dir)

    def _active_job_count_locked(self) -> int:
        return sum(
            1
            for record in self._jobs.values()
            if record.job.status in {MediaJobStatus.QUEUED, MediaJobStatus.PROCESSING}
        )

    def _stage_frames_to_temp_dir(
        self, submission: ValidatedJobSubmission
    ) -> tuple[Path, tuple[_StoredFrameSpec, ...]]:
        parent = str(self._work_dir) if self._work_dir is not None else None
        temp_dir = Path(tempfile.mkdtemp(prefix="posterys-job-", dir=parent))
        try:
            os.chmod(temp_dir, 0o700)
            specs: list[_StoredFrameSpec] = []
            for frame in submission.frames:
                # Never trust or use client-supplied filenames on disk.
                target_path = temp_dir / f"frame-{frame.index:03d}.bin"
                target_path.write_bytes(frame.data)
                specs.append(
                    _StoredFrameSpec(
                        index=frame.index,
                        timestamp_ms=frame.timestamp_ms,
                        image_size=frame.image_size,
                        file_path=target_path,
                    )
                )
            return temp_dir, tuple(specs)
        except Exception:
            self._cleanup_dir(temp_dir)
            raise

    def create_job(self, submission: ValidatedJobSubmission) -> MediaJob:
        manifest = submission.manifest
        temp_dir: Path | None = None

        with self._lock:
            if self._closed:
                raise ServiceUnavailableError()
            self._prune_locked()

            existing_id = self._request_keys.get(manifest.clientRequestId)
            if existing_id is not None and existing_id in self._jobs:
                existing = self._jobs[existing_id]
                if existing.fingerprint != submission.fingerprint:
                    raise RequestKeyConflictError()
                return existing.job.model_copy(deep=True)

            if self._active_job_count_locked() >= self._max_active_jobs:
                raise TooManyJobsError()

        # Stage validated frame bytes outside the lock, then atomically register the job.
        temp_dir, frame_specs = self._stage_frames_to_temp_dir(submission)

        try:
            with self._lock:
                if self._closed:
                    self._cleanup_dir(temp_dir)
                    raise ServiceUnavailableError()
                self._prune_locked()

                existing_id = self._request_keys.get(manifest.clientRequestId)
                if existing_id is not None and existing_id in self._jobs:
                    self._cleanup_dir(temp_dir)
                    existing = self._jobs[existing_id]
                    if existing.fingerprint != submission.fingerprint:
                        raise RequestKeyConflictError()
                    return existing.job.model_copy(deep=True)

                if self._active_job_count_locked() >= self._max_active_jobs:
                    self._cleanup_dir(temp_dir)
                    raise TooManyJobsError()

                now = utc_now_ms()
                job_id = f"job-{uuid4().hex}"
                job = MediaJob(
                    schemaVersion=MEDIA_JOB_SCHEMA_VERSION,
                    jobId=job_id,
                    clientRequestId=manifest.clientRequestId,
                    inputType=manifest.inputType,
                    view=manifest.view,
                    createdAt=now,
                    updatedAt=now,
                    totalFrames=len(frame_specs),
                    processedFrames=0,
                    status=MediaJobStatus.QUEUED,
                    assessmentId=None,
                    error=None,
                )
                record = _JobRecord(
                    job=job,
                    fingerprint=submission.fingerprint,
                    frame_specs=frame_specs,
                    apply_exif_orientation=(manifest.inputType == MediaInputType.IMAGE),
                    cancel_event=Event(),
                    temp_dir=temp_dir,
                    created_monotonic=self._clock(),
                )
                self._jobs[job_id] = record
                self._request_keys[manifest.clientRequestId] = job_id
                record.future = self._executor.submit(self._run_job, job_id)
                return job.model_copy(deep=True)
        except JobServiceError:
            raise
        except Exception:
            self._cleanup_dir(temp_dir)
            raise

    def get_job(self, job_id: str) -> MediaJob:
        with self._lock:
            self._prune_locked()
            record = self._jobs.get(job_id)
            if record is None:
                raise JobNotFoundError()
            return record.job.model_copy(deep=True)

    def get_result(self, job_id: str) -> MediaJobResult:
        with self._lock:
            self._prune_locked()
            record = self._jobs.get(job_id)
            if record is None:
                raise JobNotFoundError()
            if record.job.status != MediaJobStatus.COMPLETED or record.result is None:
                raise JobNotCompletedError(record.job.status)
            return record.result.model_copy(deep=True)

    def cancel_job(self, job_id: str) -> MediaJob:
        dir_to_cleanup: Path | None = None
        with self._lock:
            self._prune_locked()
            record = self._jobs.get(job_id)
            if record is None:
                raise JobNotFoundError()

            if record.job.status in TERMINAL_JOB_STATUSES:
                return record.job.model_copy(deep=True)

            record.cancel_event.set()
            record.job = record.job.model_copy(
                update={
                    "status": MediaJobStatus.CANCELLED,
                    "updatedAt": _monotonic_utc(record.job.updatedAt),
                    "assessmentId": None,
                    "error": None,
                }
            )
            record.completed_monotonic = self._clock()

            # If the queued future was cancelled before starting, clean temp files immediately.
            if record.future is not None and record.future.cancel():
                dir_to_cleanup = record.temp_dir
                record.temp_dir = None

            snapshot = record.job.model_copy(deep=True)

        self._cleanup_dir(dir_to_cleanup)
        return snapshot

    def _run_job(self, job_id: str) -> None:
        temp_dir_to_clean: Path | None = None
        try:
            with self._lock:
                record = self._jobs.get(job_id)
                if record is None:
                    return
                temp_dir_to_clean = record.temp_dir
                if record.cancel_event.is_set() or record.job.status != MediaJobStatus.QUEUED:
                    record.temp_dir = None
                    return
                record.job = record.job.model_copy(
                    update={
                        "status": MediaJobStatus.PROCESSING,
                        "updatedAt": _monotonic_utc(record.job.updatedAt),
                    }
                )
                frame_specs = record.frame_specs
                view = record.job.view
                input_type = record.job.inputType
                apply_exif = record.apply_exif_orientation
                cancel_event = record.cancel_event

            frame_results: list[MediaFrameResult] = []
            for spec in frame_specs:
                if cancel_event.is_set():
                    return

                frame_bytes = spec.file_path.read_bytes()
                if cancel_event.is_set():
                    return

                frame_result = self._inference.analyze_frame(
                    data=frame_bytes,
                    index=spec.index,
                    timestamp_ms=spec.timestamp_ms,
                    expected_size=spec.image_size,
                    view=view,
                    apply_exif_orientation=apply_exif,
                )
                frame_results.append(frame_result)

                with self._lock:
                    record = self._jobs.get(job_id)
                    if (
                        record is None
                        or record.cancel_event.is_set()
                        or record.job.status != MediaJobStatus.PROCESSING
                    ):
                        return
                    record.job = record.job.model_copy(
                        update={
                            "processedFrames": len(frame_results),
                            "updatedAt": _monotonic_utc(record.job.updatedAt),
                        }
                    )

            with self._lock:
                record = self._jobs.get(job_id)
                if (
                    record is None
                    or record.cancel_event.is_set()
                    or record.job.status != MediaJobStatus.PROCESSING
                ):
                    return
                assessment_id = f"assessment-{uuid4().hex}"
                finished_at = _monotonic_utc(record.job.updatedAt)
                record.result = MediaJobResult(
                    schemaVersion=MEDIA_JOB_SCHEMA_VERSION,
                    jobId=job_id,
                    assessmentId=assessment_id,
                    inputType=input_type,
                    view=view,
                    createdAt=finished_at,
                    pipelineVersion=self._inference.pipeline_version,
                    frames=frame_results,
                )
                record.job = record.job.model_copy(
                    update={
                        "status": MediaJobStatus.COMPLETED,
                        "processedFrames": record.job.totalFrames,
                        "assessmentId": assessment_id,
                        "error": None,
                        "updatedAt": finished_at,
                    }
                )
                record.completed_monotonic = self._clock()
        except InferenceRuntimeError as error:
            logger.warning("Assessment job %s failed with inference error %s", job_id, error.code)
            self._mark_failed(job_id, error.code, error.public_message)
        except Exception:
            logger.exception("Assessment job %s failed unexpectedly", job_id)
            self._mark_failed(
                job_id,
                "PROCESSING_FAILED",
                "The media could not be processed. Please try again.",
            )
        finally:
            with self._lock:
                record = self._jobs.get(job_id)
                if record is not None:
                    if record.temp_dir is not None:
                        temp_dir_to_clean = record.temp_dir
                        record.temp_dir = None
            self._cleanup_dir(temp_dir_to_clean)

    def _mark_failed(self, job_id: str, code: str, safe_message: str) -> None:
        with self._lock:
            record = self._jobs.get(job_id)
            if (
                record is None
                or record.cancel_event.is_set()
                or record.job.status in TERMINAL_JOB_STATUSES
            ):
                return
            record.job = record.job.model_copy(
                update={
                    "status": MediaJobStatus.FAILED,
                    "assessmentId": None,
                    "error": MediaJobError(code=code, message=safe_message),
                    "updatedAt": _monotonic_utc(record.job.updatedAt),
                }
            )
            record.completed_monotonic = self._clock()

    def shutdown(self) -> None:
        """Cancel active jobs, wait for workers to finish, and clean all temporary directories."""
        with self._lock:
            self._closed = True
            for record in self._jobs.values():
                if record.job.status not in TERMINAL_JOB_STATUSES:
                    record.cancel_event.set()
                    record.job = record.job.model_copy(
                        update={
                            "status": MediaJobStatus.CANCELLED,
                            "updatedAt": _monotonic_utc(record.job.updatedAt),
                            "assessmentId": None,
                            "error": None,
                        }
                    )
                    record.completed_monotonic = self._clock()
                    if record.future is not None:
                        record.future.cancel()

        self._executor.shutdown(wait=True, cancel_futures=True)

        with self._lock:
            for record in self._jobs.values():
                temp_dir = record.temp_dir
                record.temp_dir = None
                self._cleanup_dir(temp_dir)

        self._inference.close()
