from io import BytesIO
from pathlib import Path

from PIL import Image, ImageFilter, ImageStat, UnidentifiedImageError

from app.media.contracts import ImageQualityMetrics

MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000

IMAGE_SIGNATURES = {
    ".jpg": ("image/jpeg", b"\xff\xd8\xff", "JPEG"),
    ".jpeg": ("image/jpeg", b"\xff\xd8\xff", "JPEG"),
    ".png": ("image/png", b"\x89PNG\r\n\x1a\n", "PNG"),
}


class UploadValidationError(ValueError):
    def __init__(self, code: str, message: str, status_code: int):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def validate_and_measure_image(
    filename: str | None,
    content_type: str | None,
    data: bytes,
) -> ImageQualityMetrics:
    if not data:
        raise UploadValidationError("EMPTY_FILE", "The selected file is empty.", 422)

    if len(data) > MAX_IMAGE_BYTES:
        raise UploadValidationError("FILE_TOO_LARGE", "The image exceeds 10 MB.", 413)

    extension = Path(filename or "").suffix.lower()
    expected = IMAGE_SIGNATURES.get(extension)

    if expected is None:
        raise UploadValidationError(
            "UNSUPPORTED_FILE_TYPE",
            "Choose a JPEG or PNG image.",
            415,
        )

    expected_mime, signature, expected_format = expected

    if not data.startswith(signature):
        raise UploadValidationError(
            "FILE_CONTENT_MISMATCH",
            "The file content does not match its filename.",
            415,
        )

    if content_type not in {None, "", "application/octet-stream", expected_mime}:
        raise UploadValidationError(
            "FILE_CONTENT_MISMATCH",
            "The browser file type does not match the image.",
            415,
        )

    try:
        with Image.open(BytesIO(data)) as image:
            width, height = image.size

            if width * height > MAX_IMAGE_PIXELS:
                raise UploadValidationError(
                    "IMAGE_DIMENSIONS_TOO_LARGE",
                    "The image exceeds 25 megapixels.",
                    422,
                )

            if image.format != expected_format:
                raise UploadValidationError(
                    "FILE_CONTENT_MISMATCH",
                    "The decoded image format does not match the extension.",
                    415,
                )

            image.verify()

        with Image.open(BytesIO(data)) as image:
            gray = image.convert("L")
            stats = ImageStat.Stat(gray)
            edge_stats = ImageStat.Stat(gray.filter(ImageFilter.FIND_EDGES))

            return ImageQualityMetrics(
                width=width,
                height=height,
                mean_brightness=float(stats.mean[0]),
                contrast_std_dev=float(stats.stddev[0]),
                edge_std_dev=float(edge_stats.stddev[0]),
            )
    except UploadValidationError:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise UploadValidationError(
            "INVALID_IMAGE",
            "The image could not be decoded.",
            422,
        ) from error