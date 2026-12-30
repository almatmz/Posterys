"""Authoritative server-side validation for asynchronous media assessment jobs."""

from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any

from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import ValidationError

from app.media.job_contracts import (
    MAX_FRAME_LONG_SIDE,
    MAX_VIDEO_DURATION_MS,
    MAX_VIDEO_FRAMES,
    MAX_VIDEO_SOURCE_PIXELS,
    MediaInputType,
    MediaJobManifest,
    MediaSize,
)
from app.media.validation import (
    IMAGE_SIGNATURES,
    MAX_IMAGE_BYTES,
    MAX_IMAGE_PIXELS,
    UploadValidationError,
)

MAX_MANIFEST_BYTES = 64 * 1024
MAX_FRAME_BYTES = 512 * 1024
MAX_TOTAL_FRAMES_BYTES = 15 * 1024 * 1024

JPEG_MAGIC = b"\xff\xd8\xff"
ALLOWED_IMAGE_MIMES = frozenset({"image/jpeg", "image/png"})


@dataclass(frozen=True)
class RawUploadedPart:
    filename: str | None
    content_type: str | None
    data: bytes


@dataclass(frozen=True)
class ValidatedFrameInput:
    index: int
    timestamp_ms: float
    image_size: MediaSize
    data: bytes


@dataclass(frozen=True)
class ValidatedJobSubmission:
    manifest: MediaJobManifest
    frames: tuple[ValidatedFrameInput, ...]
    fingerprint: str


def _reject_non_finite_json(constant: str) -> Any:
    raise ValueError(f"Non-finite JSON constant not allowed: {constant}")


def parse_and_validate_manifest(raw_manifest: str) -> MediaJobManifest:
    """Parse JSON manifest and enforce consent, schema, and cross-field constraints."""
    raw_bytes = raw_manifest.encode("utf-8")
    if len(raw_bytes) > MAX_MANIFEST_BYTES:
        raise UploadValidationError(
            "MANIFEST_TOO_LARGE",
            "The job manifest exceeds the 64 KiB limit.",
            413,
        )

    try:
        parsed = json.loads(raw_manifest, parse_constant=_reject_non_finite_json)
    except (ValueError, TypeError) as error:
        raise UploadValidationError(
            "INVALID_MANIFEST",
            "The job manifest must be valid JSON.",
            422,
        ) from error

    if not isinstance(parsed, dict):
        raise UploadValidationError(
            "INVALID_MANIFEST",
            "The job manifest must be a JSON object.",
            422,
        )

    # Consent must be explicitly boolean true (never coerced from string/int).
    if parsed.get("consentToProcess") is not True:
        raise UploadValidationError(
            "PROCESSING_CONSENT_REQUIRED",
            "Confirm processing consent before submitting media for assessment.",
            403,
        )

    input_type = parsed.get("inputType")
    mime_type = parsed.get("mimeType")

    if input_type == MediaInputType.IMAGE.value and mime_type is not None:
        if mime_type not in ALLOWED_IMAGE_MIMES:
            raise UploadValidationError(
                "UNSUPPORTED_FILE_TYPE",
                "Image assessment jobs support JPEG and PNG files only.",
                415,
            )
    elif input_type == MediaInputType.VIDEO.value:
        if mime_type is not None and mime_type != "video/mp4":
            raise UploadValidationError(
                "UNSUPPORTED_FILE_TYPE",
                "Video assessment jobs support sampled frames from MP4 videos only.",
                415,
            )
        raw_frames = parsed.get("frames")
        if isinstance(raw_frames, list) and len(raw_frames) > MAX_VIDEO_FRAMES:
            raise UploadValidationError(
                "FRAME_COUNT_EXCEEDED",
                f"Video jobs support at most {MAX_VIDEO_FRAMES} sampled frames.",
                413,
            )

    try:
        manifest = MediaJobManifest.model_validate(parsed)
    except ValidationError as error:
        raise UploadValidationError(
            "INVALID_MANIFEST",
            "The job manifest does not match the expected contract.",
            422,
        ) from error

    if manifest.inputType == MediaInputType.IMAGE:
        if manifest.sourceSize.width * manifest.sourceSize.height > MAX_IMAGE_PIXELS:
            raise UploadValidationError(
                "IMAGE_DIMENSIONS_TOO_LARGE",
                "The image exceeds 25 megapixels.",
                422,
            )
    else:
        _validate_video_manifest_cross_fields(manifest)

    return manifest


def _validate_video_manifest_cross_fields(manifest: MediaJobManifest) -> None:
    assert manifest.durationMs is not None
    assert manifest.frames is not None

    if manifest.sourceSize.width * manifest.sourceSize.height > MAX_VIDEO_SOURCE_PIXELS:
        raise UploadValidationError(
            "VIDEO_DIMENSIONS_TOO_LARGE",
            "Video source resolution exceeds the 3840 x 2160 pixel area limit.",
            422,
        )

    if not math.isfinite(manifest.durationMs) or not (0 < manifest.durationMs <= MAX_VIDEO_DURATION_MS):
        raise UploadValidationError(
            "INVALID_VIDEO_METADATA",
            "Video duration must be greater than 0 and at most 60 seconds.",
            422,
        )

    prev_timestamp: float | None = None
    prev_target: float | None = None

    for expected_index, descriptor in enumerate(manifest.frames):
        if descriptor.index != expected_index:
            raise UploadValidationError(
                "INVALID_FRAME_SEQUENCE",
                "Sampled frame indices must be sequential starting from 0.",
                422,
            )
        expected_name = f"frame-{expected_index:03d}.jpg"
        if descriptor.filename != expected_name:
            raise UploadValidationError(
                "INVALID_FRAME_FILENAME",
                "Sampled frame filenames must match their sequential index.",
                422,
            )
        if not (0 < descriptor.targetTimestampMs < manifest.durationMs):
            raise UploadValidationError(
                "INVALID_FRAME_TIMESTAMPS",
                "Target sample timestamps must fall strictly within video duration.",
                422,
            )
        if not (0 <= descriptor.timestampMs < manifest.durationMs):
            raise UploadValidationError(
                "INVALID_FRAME_TIMESTAMPS",
                "Sampled frame timestamps must fall within [0, durationMs).",
                422,
            )
        if prev_target is not None and descriptor.targetTimestampMs <= prev_target:
            raise UploadValidationError(
                "INVALID_FRAME_TIMESTAMPS",
                "Target sample timestamps must be strictly increasing.",
                422,
            )
        if prev_timestamp is not None and descriptor.timestampMs <= prev_timestamp:
            raise UploadValidationError(
                "INVALID_FRAME_TIMESTAMPS",
                "Sampled frame timestamps must be strictly increasing.",
                422,
            )
        if max(descriptor.imageSize.width, descriptor.imageSize.height) > MAX_FRAME_LONG_SIDE:
            raise UploadValidationError(
                "INVALID_FRAME_DIMENSIONS",
                f"Sampled frames must not exceed {MAX_FRAME_LONG_SIDE} pixels on the long side.",
                422,
            )
        if (
            descriptor.imageSize.width > manifest.sourceSize.width
            or descriptor.imageSize.height > manifest.sourceSize.height
        ):
            raise UploadValidationError(
                "INVALID_FRAME_DIMENSIONS",
                "Sampled frame dimensions must not upscale beyond the source video dimensions.",
                422,
            )

        prev_target = descriptor.targetTimestampMs
        prev_timestamp = descriptor.timestampMs


def _decode_and_verify_image_size(
    data: bytes,
    expected_format: str,
    max_pixels: int,
    apply_exif_orientation: bool = True,
) -> MediaSize:
    try:
        with Image.open(BytesIO(data)) as image:
            raw_width, raw_height = image.size
            if raw_width < 1 or raw_height < 1:
                raise UploadValidationError("INVALID_IMAGE", "The image has invalid dimensions.", 422)
            if raw_width * raw_height > max_pixels:
                raise UploadValidationError(
                    "IMAGE_DIMENSIONS_TOO_LARGE",
                    "The image exceeds 25 megapixels.",
                    422,
                )
            if image.format != expected_format:
                raise UploadValidationError(
                    "FILE_CONTENT_MISMATCH",
                    "The decoded image format does not match the declared media type.",
                    415,
                )
            image.verify()

        with Image.open(BytesIO(data)) as image:
            if apply_exif_orientation:
                image = ImageOps.exif_transpose(image)
            width, height = image.size
            if width * height > max_pixels:
                raise UploadValidationError(
                    "IMAGE_DIMENSIONS_TOO_LARGE",
                    "The image exceeds 25 megapixels.",
                    422,
                )
            return MediaSize(width=width, height=height)
    except UploadValidationError:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError) as error:
        raise UploadValidationError(
            "INVALID_IMAGE",
            "The uploaded image could not be decoded.",
            422,
        ) from error


def validate_image_submission(
    manifest: MediaJobManifest,
    image_part: RawUploadedPart | None,
    frame_parts: list[RawUploadedPart],
) -> ValidatedJobSubmission:
    if frame_parts or image_part is None:
        raise UploadValidationError(
            "INVALID_MEDIA_PARTS",
            "Image assessment jobs require exactly one 'file' part and no 'frames' parts.",
            422,
        )

    data = image_part.data
    if not data:
        raise UploadValidationError("EMPTY_FILE", "The selected file is empty.", 422)
    if len(data) > MAX_IMAGE_BYTES:
        raise UploadValidationError("FILE_TOO_LARGE", "The image exceeds 10 MiB.", 413)

    extension = Path(image_part.filename or "").suffix.lower()
    expected = IMAGE_SIGNATURES.get(extension)
    if expected is None:
        raise UploadValidationError(
            "UNSUPPORTED_FILE_TYPE",
            "Choose a JPEG or PNG image.",
            415,
        )

    expected_mime, signature, expected_format = expected
    if manifest.mimeType != expected_mime:
        raise UploadValidationError(
            "FILE_CONTENT_MISMATCH",
            "The manifest media type does not match the uploaded file extension.",
            415,
        )
    if not data.startswith(signature):
        raise UploadValidationError(
            "FILE_CONTENT_MISMATCH",
            "The file content does not match its filename.",
            415,
        )
    if image_part.content_type not in {None, "", "application/octet-stream", expected_mime}:
        raise UploadValidationError(
            "FILE_CONTENT_MISMATCH",
            "The uploaded content type does not match the image.",
            415,
        )

    decoded_size = _decode_and_verify_image_size(
        data,
        expected_format=expected_format,
        max_pixels=MAX_IMAGE_PIXELS,
        apply_exif_orientation=True,
    )
    if decoded_size != manifest.sourceSize:
        raise UploadValidationError(
            "IMAGE_DIMENSIONS_MISMATCH",
            "The decoded image dimensions do not match the manifest sourceSize.",
            422,
        )

    frame = ValidatedFrameInput(
        index=0,
        timestamp_ms=0,
        image_size=decoded_size,
        data=data,
    )
    fingerprint = compute_submission_fingerprint(manifest, (frame,))
    return ValidatedJobSubmission(
        manifest=manifest,
        frames=(frame,),
        fingerprint=fingerprint,
    )


def validate_video_submission(
    manifest: MediaJobManifest,
    image_part: RawUploadedPart | None,
    frame_parts: list[RawUploadedPart],
) -> ValidatedJobSubmission:
    assert manifest.frames is not None

    if image_part is not None:
        raise UploadValidationError(
            "INVALID_MEDIA_PARTS",
            "Video assessment jobs accept sampled 'frames' parts only, not an original video 'file'.",
            422,
        )
    if len(frame_parts) > MAX_VIDEO_FRAMES:
        raise UploadValidationError(
            "FRAME_COUNT_EXCEEDED",
            f"Video jobs support at most {MAX_VIDEO_FRAMES} sampled frames.",
            413,
        )
    if len(frame_parts) != len(manifest.frames):
        raise UploadValidationError(
            "FRAME_COUNT_MISMATCH",
            "The number of uploaded frames does not match the manifest.",
            422,
        )

    validated_frames: list[ValidatedFrameInput] = []
    total_bytes = 0

    for descriptor, part in zip(manifest.frames, frame_parts, strict=True):
        if (part.filename or "") != descriptor.filename:
            raise UploadValidationError(
                "FRAME_FILENAME_MISMATCH",
                f"Uploaded frame filename does not match manifest descriptor '{descriptor.filename}'.",
                422,
            )
        data = part.data
        if not data:
            raise UploadValidationError(
                "EMPTY_FILE",
                f"Sampled frame '{descriptor.filename}' is empty.",
                422,
            )
        if len(data) > MAX_FRAME_BYTES:
            raise UploadValidationError(
                "FRAME_TOO_LARGE",
                f"Sampled frame '{descriptor.filename}' exceeds the 512 KiB per-frame limit.",
                413,
            )
        total_bytes += len(data)
        if total_bytes > MAX_TOTAL_FRAMES_BYTES:
            raise UploadValidationError(
                "PAYLOAD_TOO_LARGE",
                "Total uploaded sampled frames exceed the 15 MiB limit.",
                413,
            )
        if part.content_type not in {None, "", "application/octet-stream", "image/jpeg"}:
            raise UploadValidationError(
                "UNSUPPORTED_FILE_TYPE",
                "Sampled video frames must be encoded as image/jpeg.",
                415,
            )
        if not data.startswith(JPEG_MAGIC):
            raise UploadValidationError(
                "FILE_CONTENT_MISMATCH",
                f"Sampled frame '{descriptor.filename}' is not a valid JPEG image.",
                415,
            )

        decoded_size = _decode_and_verify_image_size(
            data,
            expected_format="JPEG",
            max_pixels=MAX_FRAME_LONG_SIDE * MAX_FRAME_LONG_SIDE,
            apply_exif_orientation=False,
        )
        if decoded_size != descriptor.imageSize:
            raise UploadValidationError(
                "FRAME_DIMENSIONS_MISMATCH",
                f"Decoded dimensions for '{descriptor.filename}' do not match the manifest.",
                422,
            )

        validated_frames.append(
            ValidatedFrameInput(
                index=descriptor.index,
                timestamp_ms=descriptor.timestampMs,
                image_size=decoded_size,
                data=data,
            )
        )

    frames_tuple = tuple(validated_frames)
    fingerprint = compute_submission_fingerprint(manifest, frames_tuple)
    return ValidatedJobSubmission(
        manifest=manifest,
        frames=frames_tuple,
        fingerprint=fingerprint,
    )


def compute_submission_fingerprint(
    manifest: MediaJobManifest,
    frames: tuple[ValidatedFrameInput, ...],
) -> str:
    """Compute a deterministic SHA-256 fingerprint of manifest + binary frame payloads."""
    hasher = hashlib.sha256()
    canonical_manifest = json.dumps(
        manifest.model_dump(mode="json", exclude_none=True),
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    hasher.update(len(canonical_manifest).to_bytes(8, "big"))
    hasher.update(canonical_manifest)
    hasher.update(len(frames).to_bytes(4, "big"))
    for frame in frames:
        hasher.update(frame.index.to_bytes(4, "big"))
        hasher.update(len(frame.data).to_bytes(8, "big"))
        hasher.update(hashlib.sha256(frame.data).digest())
    return hasher.hexdigest()
