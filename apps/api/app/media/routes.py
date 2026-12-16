from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.media.contracts import (
    AssessmentView,
    MediaAssessmentResult,
)
from app.media.quality import evaluate_image_quality
from app.media.validation import (
    MAX_IMAGE_BYTES,
    UploadValidationError,
    validate_and_measure_image,
)

router = APIRouter(prefix="/api/v1", tags=["Media assessments"])


def problem(status_code: int, code: str, message: str) -> HTTPException:
    return HTTPException(
        status_code=status_code,
        detail={
            "code": code,
            "message": message,
            "details": {},
        },
    )


@router.post(
    "/assessments/images",
    response_model=MediaAssessmentResult,
    status_code=201,
    summary="Validate and check one uploaded JPEG or PNG image",
)
async def create_image_assessment(
    file: UploadFile = File(...),
    view: AssessmentView = Form(...),
    consent_to_process: bool = Form(False),
) -> MediaAssessmentResult:
    if not consent_to_process:
        await file.close()
        raise problem(
            403,
            "PROCESSING_CONSENT_REQUIRED",
            "Confirm that you want this image sent to the server.",
        )

    try:
        data = await file.read(MAX_IMAGE_BYTES + 1)
        metrics = validate_and_measure_image(file.filename, file.content_type, data)
    except UploadValidationError as error:
        raise problem(error.status_code, error.code, error.message) from error
    finally:
        await file.close()

    quality = evaluate_image_quality(metrics)
    now = datetime.now(timezone.utc)

    return MediaAssessmentResult(
        assessment_id=uuid4(),
        created_at=now,
        view=view,
        quality=quality,
        reasons=["POSE_ANALYSIS_NOT_CONNECTED"],
        pipeline_version="image-quality-baseline/0.1.0",
    )