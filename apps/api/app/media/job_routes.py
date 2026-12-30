"""HTTP adapter for asynchronous media assessment jobs (POST-22)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from starlette.datastructures import UploadFile as StarletteUploadFile
from starlette.formparsers import MultiPartException

from app.media.job_contracts import (
    MAX_VIDEO_FRAMES,
    MediaInputType,
    MediaJob,
    MediaJobResult,
)
from app.media.job_service import JobServiceError, MediaJobService
from app.media.job_validation import (
    MAX_FRAME_BYTES,
    MAX_MANIFEST_BYTES,
    MAX_TOTAL_FRAMES_BYTES,
    RawUploadedPart,
    parse_and_validate_manifest,
    validate_image_submission,
    validate_video_submission,
)
from app.media.validation import MAX_IMAGE_BYTES, UploadValidationError

ALLOWED_MULTIPART_FIELDS = frozenset({"manifest", "file", "frames"})

CREATE_JOB_OPENAPI_EXTRA = {
    "requestBody": {
        "required": True,
        "content": {
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": ["manifest"],
                    "properties": {
                        "manifest": {
                            "type": "string",
                            "description": "JSON string matching MediaJobManifest (schemaVersion 0.1.0-draft).",
                        },
                        "file": {
                            "type": "string",
                            "format": "binary",
                            "description": "Single JPEG or PNG image when manifest.inputType is 'image'.",
                        },
                        "frames": {
                            "type": "array",
                            "items": {"type": "string", "format": "binary"},
                            "description": "1 to 30 sampled JPEG frames matching manifest.frames when manifest.inputType is 'video'.",
                        },
                    },
                }
            }
        },
    }
}


def _problem(
    status_code: int,
    code: str,
    message: str,
    *,
    headers: dict[str, str] | None = None,
) -> HTTPException:
    return HTTPException(
        status_code=status_code,
        detail={"code": code, "message": message, "details": {}},
        headers=headers,
    )


def _from_service_error(error: JobServiceError) -> HTTPException:
    headers = {"Retry-After": str(error.retry_after)} if error.retry_after is not None else None
    return _problem(error.status_code, error.code, error.message, headers=headers)


def create_media_job_router(service: MediaJobService) -> APIRouter:
    router = APIRouter(prefix="/api/v1/assessment-jobs", tags=["Assessment jobs"])

    @router.post(
        "",
        response_model=MediaJob,
        status_code=202,
        summary="Validate uploaded media and enqueue an asynchronous assessment job",
        openapi_extra=CREATE_JOB_OPENAPI_EXTRA,
    )
    async def create_assessment_job(request: Request) -> MediaJob:
        content_type = request.headers.get("content-type", "")
        if not content_type.lower().startswith("multipart/form-data"):
            raise _problem(
                415,
                "UNSUPPORTED_CONTENT_TYPE",
                "Assessment job submissions must use multipart/form-data.",
            )

        form = None
        try:
            form = await request.form(
                max_files=MAX_VIDEO_FRAMES + 5,
                max_fields=MAX_VIDEO_FRAMES + 10,
                max_part_size=MAX_MANIFEST_BYTES + 16 * 1024,
            )
        except (MultiPartException, HTTPException) as error:
            detail_text = str(getattr(error, "detail", error)).lower()
            if "too many" in detail_text or "exceeded maximum size" in detail_text:
                raise _problem(
                    413,
                    "PAYLOAD_TOO_LARGE",
                    "The uploaded multipart payload exceeds allowed size or part limits.",
                ) from None
            raise _problem(
                422,
                "INVALID_MULTIPART_REQUEST",
                "The multipart upload payload could not be parsed.",
            ) from None

        try:
            manifest_values: list[str] = []
            file_parts: list[StarletteUploadFile] = []
            frame_uploads: list[StarletteUploadFile] = []

            for key, value in form.multi_items():
                if key not in ALLOWED_MULTIPART_FIELDS:
                    raise _problem(
                        422,
                        "INVALID_MEDIA_PARTS",
                        "Unexpected multipart field in assessment job request.",
                    )
                if key == "manifest":
                    if not isinstance(value, str):
                        raise _problem(
                            422,
                            "INVALID_MANIFEST",
                            "The manifest part must be a JSON text field.",
                        )
                    manifest_values.append(value)
                elif key == "file":
                    if not isinstance(value, StarletteUploadFile):
                        raise _problem(
                            422,
                            "INVALID_MEDIA_PARTS",
                            "The 'file' part must be an uploaded media file.",
                        )
                    file_parts.append(value)
                elif key == "frames":
                    if not isinstance(value, StarletteUploadFile):
                        raise _problem(
                            422,
                            "INVALID_MEDIA_PARTS",
                            "Each 'frames' part must be an uploaded JPEG file.",
                        )
                    frame_uploads.append(value)

            if len(manifest_values) != 1:
                raise _problem(
                    422,
                    "INVALID_MANIFEST",
                    "Exactly one 'manifest' JSON field is required.",
                )
            if len(file_parts) > 1:
                raise _problem(
                    422,
                    "INVALID_MEDIA_PARTS",
                    "At most one 'file' part may be uploaded.",
                )

            manifest = parse_and_validate_manifest(manifest_values[0])

            raw_image: RawUploadedPart | None = None
            raw_frames: list[RawUploadedPart] = []

            if manifest.inputType == MediaInputType.IMAGE:
                if frame_uploads or not file_parts:
                    raise UploadValidationError(
                        "INVALID_MEDIA_PARTS",
                        "Image assessment jobs require exactly one 'file' part and no 'frames' parts.",
                        422,
                    )
                upload = file_parts[0]
                data = await upload.read(MAX_IMAGE_BYTES + 1)
                raw_image = RawUploadedPart(
                    filename=upload.filename,
                    content_type=upload.content_type,
                    data=data,
                )
                submission = validate_image_submission(manifest, raw_image, raw_frames)
            else:
                if file_parts:
                    raise UploadValidationError(
                        "INVALID_MEDIA_PARTS",
                        "Video assessment jobs accept sampled 'frames' parts only, not an original video 'file'.",
                        422,
                    )
                if len(frame_uploads) > MAX_VIDEO_FRAMES:
                    raise UploadValidationError(
                        "FRAME_COUNT_EXCEEDED",
                        f"Video jobs support at most {MAX_VIDEO_FRAMES} sampled frames.",
                        413,
                    )
                running_total = 0
                for upload in frame_uploads:
                    data = await upload.read(MAX_FRAME_BYTES + 1)
                    if len(data) > MAX_FRAME_BYTES:
                        raise UploadValidationError(
                            "FRAME_TOO_LARGE",
                            "A sampled frame exceeds the 512 KiB per-frame limit.",
                            413,
                        )
                    running_total += len(data)
                    if running_total > MAX_TOTAL_FRAMES_BYTES:
                        raise UploadValidationError(
                            "PAYLOAD_TOO_LARGE",
                            "Total uploaded sampled frames exceed the 15 MiB limit.",
                            413,
                        )
                    raw_frames.append(
                        RawUploadedPart(
                            filename=upload.filename,
                            content_type=upload.content_type,
                            data=data,
                        )
                    )
                submission = validate_video_submission(manifest, raw_image, raw_frames)

            return service.create_job(submission)
        except UploadValidationError as error:
            raise _problem(error.status_code, error.code, error.message) from None
        except JobServiceError as error:
            raise _from_service_error(error) from None
        finally:
            if form is not None:
                await form.close()

    @router.get(
        "/{job_id}",
        response_model=MediaJob,
        summary="Get the current status snapshot of an assessment job",
    )
    def get_assessment_job(job_id: str) -> MediaJob:
        try:
            return service.get_job(job_id)
        except JobServiceError as error:
            raise _from_service_error(error) from None

    @router.get(
        "/{job_id}/result",
        response_model=MediaJobResult,
        summary="Fetch the completed assessment result for a job",
    )
    def get_assessment_job_result(job_id: str) -> MediaJobResult:
        try:
            return service.get_result(job_id)
        except JobServiceError as error:
            raise _from_service_error(error) from None

    @router.post(
        "/{job_id}/cancel",
        response_model=MediaJob,
        summary="Request cancellation of a queued or processing assessment job",
    )
    def cancel_assessment_job(job_id: str) -> MediaJob:
        try:
            return service.cancel_job(job_id)
        except JobServiceError as error:
            raise _from_service_error(error) from None

    return router
