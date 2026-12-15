from app.media.contracts import FrameQuality, ImageQualityMetrics, ImageQualityStatus


def evaluate_image_quality(metrics: ImageQualityMetrics) -> FrameQuality:
    reasons: list[str] = []
    unusable = False
    degraded = False

    if metrics.width < 320 or metrics.height < 320:
        reasons.append("LOW_RESOLUTION")
        unusable = True

    if metrics.mean_brightness < 20:
        reasons.append("TOO_DARK")
        unusable = True
    elif metrics.mean_brightness < 35:
        reasons.append("LOW_LIGHT")
        degraded = True
    elif metrics.mean_brightness > 245:
        reasons.append("OVEREXPOSED")
        unusable = True
    elif metrics.mean_brightness > 220:
        reasons.append("BRIGHT_FRAME")
        degraded = True

    if metrics.contrast_std_dev < 10:
        reasons.append("LOW_CONTRAST")
        unusable = True
    elif metrics.contrast_std_dev < 25:
        reasons.append("LIMITED_CONTRAST")
        degraded = True

    if metrics.edge_std_dev < 4:
        reasons.append("POSSIBLY_BLURRED")
        degraded = True

    if unusable:
        status = ImageQualityStatus.UNUSABLE
    elif degraded:
        status = ImageQualityStatus.DEGRADED
    else:
        status = ImageQualityStatus.USABLE

    reasons.append("PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER")

    return FrameQuality(
        image_status=status,
        person_visibility="NOT_EVALUATED",
        visible_landmark_ratio=None,
        metrics=metrics,
        reasons=reasons,
    )