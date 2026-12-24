from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app
from app.media.contracts import ImageQualityMetrics, ImageQualityStatus
from app.media.quality import evaluate_image_quality


def make_png(width: int, height: int, background: int, stripe: int | None = None) -> bytes:
    image = Image.new("RGB", (width, height), (background, background, background))
    if stripe is not None:
        draw = ImageDraw.Draw(image)
        for x in range(0, width, 16):
            draw.rectangle([x, 0, x + 7, height], fill=(stripe, stripe, stripe))
    buf = BytesIO()
    image.save(buf, format="PNG")
    return buf.getvalue()


def test_evaluate_image_quality_thresholds():
    usable = evaluate_image_quality(
        ImageQualityMetrics(
            width=640,
            height=480,
            mean_brightness=128,
            contrast_std_dev=40,
            edge_std_dev=12,
        )
    )
    assert usable.image_status == ImageQualityStatus.USABLE
    assert usable.reasons == ["PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER"]

    too_dark = evaluate_image_quality(
        ImageQualityMetrics(
            width=640,
            height=480,
            mean_brightness=12,
            contrast_std_dev=30,
            edge_std_dev=10,
        )
    )
    assert too_dark.image_status == ImageQualityStatus.UNUSABLE
    assert "TOO_DARK" in too_dark.reasons

    low_light = evaluate_image_quality(
        ImageQualityMetrics(
            width=640,
            height=480,
            mean_brightness=28,
            contrast_std_dev=30,
            edge_std_dev=10,
        )
    )
    assert low_light.image_status == ImageQualityStatus.DEGRADED
    assert "LOW_LIGHT" in low_light.reasons

    overexposed = evaluate_image_quality(
        ImageQualityMetrics(
            width=640,
            height=480,
            mean_brightness=250,
            contrast_std_dev=30,
            edge_std_dev=10,
        )
    )
    assert overexposed.image_status == ImageQualityStatus.UNUSABLE
    assert "OVEREXPOSED" in overexposed.reasons

    low_res = evaluate_image_quality(
        ImageQualityMetrics(
            width=200,
            height=200,
            mean_brightness=128,
            contrast_std_dev=40,
            edge_std_dev=12,
        )
    )
    assert low_res.image_status == ImageQualityStatus.UNUSABLE
    assert "LOW_RESOLUTION" in low_res.reasons


def test_image_assessment_route_reports_usable_and_unusable_quality():
    with TestClient(create_app()) as client:
        usable_png = make_png(480, 480, background=90, stripe=180)
        response = client.post(
            "/api/v1/assessments/images",
            data={"view": "front", "consent_to_process": "true"},
            files={"file": ("good.png", usable_png, "image/png")},
        )
        assert response.status_code == 201
        body = response.json()
        assert body["quality"]["imageStatus"] == "USABLE"

        dark_png = make_png(480, 480, background=8)
        dark_response = client.post(
            "/api/v1/assessments/images",
            data={"view": "front", "consent_to_process": "true"},
            files={"file": ("dark.png", dark_png, "image/png")},
        )
        assert dark_response.status_code == 201
        dark_body = dark_response.json()
        assert dark_body["quality"]["imageStatus"] == "UNUSABLE"
        assert "TOO_DARK" in dark_body["quality"]["reasons"]
        assert "LOW_CONTRAST" in dark_body["quality"]["reasons"]

        small_png = make_png(160, 160, background=90, stripe=180)
        small_response = client.post(
            "/api/v1/assessments/images",
            data={"view": "front", "consent_to_process": "true"},
            files={"file": ("small.png", small_png, "image/png")},
        )
        assert small_response.status_code == 201
        assert "LOW_RESOLUTION" in small_response.json()["quality"]["reasons"]
