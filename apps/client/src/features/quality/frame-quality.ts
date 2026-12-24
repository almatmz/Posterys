import type {
  FrameLightingMetrics,
  FrameQualityAssessment,
  ImageQualityStatus,
  Landmark,
  PersonVisibilityStatus,
  PoseFrame,
  QualityCheckCategory,
  QualityCheckStatus,
  QualityCheckSummary,
  QualityIssue,
  QualityIssueSeverity,
  SessionSummary,
} from '../../../../../contracts/types';
import { MIN_LANDMARK_VISIBILITY, normalizeUnorientedAngleDeg } from '../assessment/geometry';

// MediaPipe Pose 33-point landmark indices.
const NOSE = 0;
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;
const LEFT_HIP = 23;
const RIGHT_HIP = 24;
const LEFT_KNEE = 25;
const RIGHT_KNEE = 26;
const LEFT_ANKLE = 27;
const RIGHT_ANKLE = 28;

export const NON_MEDICAL_QUALITY_DISCLAIMER =
  'Camera quality checks evaluate visibility, framing, lighting, and position for reference-based posture tracking only. They do not provide a medical diagnosis.';

export interface FrameQualityThresholds {
  minLandmarkVisibility: number;
  warnLandmarkVisibility: number;
  minWidth: number;
  minHeight: number;
  edgeMargin: number;
  minShoulderSpanUnusable: number;
  minShoulderSpanWarn: number;
  maxShoulderSpanWarn: number;
  maxShoulderSpanUnusable: number;
  minBrightnessUnusable: number;
  minBrightnessWarn: number;
  maxBrightnessWarn: number;
  maxBrightnessUnusable: number;
  minContrastUnusable: number;
  minContrastWarn: number;
  maxHorizontalOffsetWarn: number;
  maxHorizontalOffsetUnusable: number;
  minNoseY: number;
  maxNoseY: number;
  maxShoulderMidY: number;
  maxCameraTiltDeg: number;
  minFrontShoulderToHeadRatioWarn: number;
  minFrontShoulderToHeadRatioUnusable: number;
}

/**
 * Proposed experimental defaults coordinated with geometry.ts (0.6 visibility)
 * and apps/api/app/media/quality.py (320x320, brightness 20/35/220/245, contrast 10/25).
 * They are engineering starting values for team evaluation, not clinical limits.
 */
export const DEFAULT_FRAME_QUALITY_THRESHOLDS: FrameQualityThresholds = {
  minLandmarkVisibility: MIN_LANDMARK_VISIBILITY,
  warnLandmarkVisibility: 0.72,
  minWidth: 320,
  minHeight: 320,
  edgeMargin: 0.04,
  minShoulderSpanUnusable: 0.1,
  minShoulderSpanWarn: 0.16,
  maxShoulderSpanWarn: 0.75,
  maxShoulderSpanUnusable: 0.85,
  minBrightnessUnusable: 20,
  minBrightnessWarn: 35,
  maxBrightnessWarn: 220,
  maxBrightnessUnusable: 245,
  minContrastUnusable: 10,
  minContrastWarn: 25,
  maxHorizontalOffsetWarn: 0.22,
  maxHorizontalOffsetUnusable: 0.34,
  minNoseY: 0.08,
  maxNoseY: 0.65,
  maxShoulderMidY: 0.84,
  maxCameraTiltDeg: 35,
  minFrontShoulderToHeadRatioWarn: 0.55,
  minFrontShoulderToHeadRatioUnusable: 0.35,
};

export interface QualityReasonDefinition {
  category: QualityCheckCategory;
  defaultSeverity: QualityIssueSeverity;
  message: string;
  recoveryHint: string;
}

/** Shared non-medical warnings and recovery hints for both live camera and uploaded media checks. */
export const QUALITY_REASON_CATALOG: Record<string, QualityReasonDefinition> = {
  NO_PERSON_DETECTED: {
    category: 'person_visibility',
    defaultSeverity: 'blocking',
    message: 'No person is detected in the camera view.',
    recoveryHint: 'Step into the camera view so your face and both shoulders are clearly visible.',
  },
  REQUIRED_LANDMARKS_OCCLUDED: {
    category: 'person_visibility',
    defaultSeverity: 'blocking',
    message: 'Your face or shoulders are partially hidden.',
    recoveryHint: 'Remove obstructions and keep your face and both shoulders clearly visible.',
  },
  LOW_LANDMARK_CONFIDENCE: {
    category: 'person_visibility',
    defaultSeverity: 'warning',
    message: 'Key landmarks have low tracking confidence.',
    recoveryHint: 'Face the camera clearly with even lighting and avoid blocking your shoulders.',
  },
  LOW_RESOLUTION: {
    category: 'frame_coverage',
    defaultSeverity: 'blocking',
    message: 'Frame resolution is too low for reliable landmark tracking.',
    recoveryHint: 'Use a higher-resolution camera mode or image (at least 320 × 320 pixels).',
  },
  SUBJECT_CLIPPED: {
    category: 'frame_coverage',
    defaultSeverity: 'blocking',
    message: 'Your head or shoulders extend outside the camera frame.',
    recoveryHint:
      'Move slightly back or adjust the camera so your head and both shoulders fit inside the view.',
  },
  NEAR_FRAME_EDGE: {
    category: 'frame_coverage',
    defaultSeverity: 'warning',
    message: 'Your head or shoulders are very close to the frame edge.',
    recoveryHint: 'Leave a small margin around your head and shoulders inside the frame.',
  },
  SUBJECT_TOO_FAR: {
    category: 'frame_coverage',
    defaultSeverity: 'blocking',
    message: 'You appear too far from the camera.',
    recoveryHint: 'Move closer to the camera so your head and shoulders fill more of the frame.',
  },
  SUBJECT_TOO_CLOSE: {
    category: 'frame_coverage',
    defaultSeverity: 'blocking',
    message: 'You are very close to the camera.',
    recoveryHint:
      'Move back slightly so both shoulders and your head remain comfortably inside the frame.',
  },
  FULL_BODY_NOT_IN_FRAME: {
    category: 'frame_coverage',
    defaultSeverity: 'warning',
    message: 'Parts of the full body (hips, knees, or ankles) are not clearly in frame.',
    recoveryHint:
      'Step back about 2–3 meters so your full body from head to ankles fits in the image.',
  },
  TOO_DARK: {
    category: 'lighting',
    defaultSeverity: 'blocking',
    message: 'The camera view is too dark for reliable landmark tracking.',
    recoveryHint: 'Turn on a light in front of you or move to a brighter area.',
  },
  LOW_LIGHT: {
    category: 'lighting',
    defaultSeverity: 'warning',
    message: 'Lighting is dim, which can reduce tracking stability.',
    recoveryHint: 'Add soft front lighting so your face and shoulders are evenly lit.',
  },
  OVEREXPOSED: {
    category: 'lighting',
    defaultSeverity: 'blocking',
    message: 'The image is overexposed with very bright glare.',
    recoveryHint: 'Reduce direct light or move away from bright windows behind or in front of you.',
  },
  BRIGHT_FRAME: {
    category: 'lighting',
    defaultSeverity: 'warning',
    message: 'The camera view is very bright.',
    recoveryHint: 'Soften overhead or window glare to keep your outline clear.',
  },
  LOW_CONTRAST: {
    category: 'lighting',
    defaultSeverity: 'blocking',
    message: 'Contrast is too low to separate your posture from the background.',
    recoveryHint:
      'Improve lighting or choose a plainer background that contrasts with your clothing.',
  },
  LIMITED_CONTRAST: {
    category: 'lighting',
    defaultSeverity: 'warning',
    message: 'Contrast between you and the background is limited.',
    recoveryHint: 'Adjust lighting or avoid blending into the background for steadier tracking.',
  },
  POSSIBLY_BLURRED: {
    category: 'lighting',
    defaultSeverity: 'warning',
    message: 'The image appears soft or slightly blurred.',
    recoveryHint: 'Clean the camera lens, hold steady, and retake the photo in sharper focus.',
  },
  SUBJECT_OFF_CENTER: {
    category: 'camera_position',
    defaultSeverity: 'warning',
    message: 'You are positioned off to one side of the frame.',
    recoveryHint:
      'Center your head and shoulders in front of the camera or shift the camera horizontally.',
  },
  CAMERA_TOO_LOW: {
    category: 'camera_position',
    defaultSeverity: 'warning',
    message: 'Your head is very close to the top of the frame.',
    recoveryHint: 'Raise or tilt the camera slightly upward, or sit a little further back.',
  },
  CAMERA_TOO_HIGH: {
    category: 'camera_position',
    defaultSeverity: 'warning',
    message: 'You appear very low in the camera frame.',
    recoveryHint: 'Lower or tilt the camera slightly downward toward eye or chest level.',
  },
  CAMERA_TILTED: {
    category: 'camera_position',
    defaultSeverity: 'warning',
    message: 'The camera view appears strongly tilted.',
    recoveryHint: 'Level the camera so it sits horizontally before calibrating your reference.',
  },
  CAMERA_ANGLE_OBLIQUE: {
    category: 'camera_position',
    defaultSeverity: 'warning',
    message: 'The camera appears angled strongly to the side for a front-view check.',
    recoveryHint: 'Position the camera directly in front of you and face forward.',
  },
  CAMERA_ANGLE_INVERTED: {
    category: 'camera_position',
    defaultSeverity: 'blocking',
    message: 'Camera orientation appears upside down or inverted.',
    recoveryHint: 'Check your camera mounting or orientation so your head is above your shoulders.',
  },
  UNSUPPORTED_CAMERA_VIEW: {
    category: 'camera_position',
    defaultSeverity: 'blocking',
    message: 'Seated monitoring requires a front-facing camera view.',
    recoveryHint: 'Place the camera directly in front of you at roughly eye level.',
  },
  PERSON_VISIBILITY_NOT_EVALUATED_ON_SERVER: {
    category: 'person_visibility',
    defaultSeverity: 'warning',
    message: 'Person visibility is not evaluated on the server yet.',
    recoveryHint: 'Review the local landmark preview before relying on this uploaded image.',
  },
};

export function describeQualityReason(
  code: string,
  severityOverride?: QualityIssueSeverity,
): QualityIssue {
  const entry = QUALITY_REASON_CATALOG[code];
  if (entry) {
    return {
      code,
      category: entry.category,
      severity: severityOverride ?? entry.defaultSeverity,
      message: entry.message,
      recoveryHint: entry.recoveryHint,
    };
  }
  return {
    code,
    category: 'frame_coverage',
    severity: severityOverride ?? 'warning',
    message: `Camera quality condition: ${code.replaceAll('_', ' ').toLowerCase()}.`,
    recoveryHint: 'Adjust framing, lighting, or camera position and check again.',
  };
}

export interface EvaluateFrameQualityOptions {
  mode?: SessionSummary['mode'];
  lighting?: FrameLightingMetrics | null;
  thresholds?: Partial<FrameQualityThresholds>;
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function isFinitePoint(point: Landmark | undefined): point is Landmark {
  return (
    !!point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Number.isFinite(point.visibility)
  );
}

function isInFrame(point: Landmark): boolean {
  return point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}

function isNearEdge(point: Landmark, margin: number): boolean {
  return point.x < margin || point.x > 1 - margin || point.y < margin || point.y > 1 - margin;
}

function summarizeCategory(
  category: QualityCheckCategory,
  issues: QualityIssue[],
  evaluated: boolean,
): QualityCheckSummary {
  const matching = issues.filter((issue) => issue.category === category);
  if (matching.length === 0) {
    return {
      category,
      status: evaluated ? 'PASS' : 'NOT_EVALUATED',
      codes: [],
    };
  }
  const status: QualityCheckStatus = matching.some((issue) => issue.severity === 'blocking')
    ? 'FAIL'
    : 'WARN';
  return {
    category,
    status,
    codes: matching.map((issue) => issue.code),
  };
}

const CATEGORY_ORDER: Record<QualityCheckCategory, number> = {
  person_visibility: 0,
  frame_coverage: 1,
  lighting: 2,
  camera_position: 3,
};

/**
 * Evaluate person visibility, frame coverage, lighting, and camera position for a PoseFrame.
 * Returns a UI-consumable quality response with actionable non-medical recovery hints.
 */
export function evaluateFrameQuality(
  frame: PoseFrame,
  options: EvaluateFrameQualityOptions = {},
): FrameQualityAssessment {
  const mode = options.mode ?? 'seated';
  const thresholds: FrameQualityThresholds = {
    ...DEFAULT_FRAME_QUALITY_THRESHOLDS,
    ...options.thresholds,
  };
  const lighting = options.lighting ?? null;
  const issues: QualityIssue[] = [];
  const addIssue = (code: string, severity?: QualityIssueSeverity) => {
    if (issues.some((existing) => existing.code === code)) return;
    issues.push(describeQualityReason(code, severity));
  };

  const width = Number.isFinite(frame.imageSize.width)
    ? Math.max(0, Math.round(frame.imageSize.width))
    : 0;
  const height = Number.isFinite(frame.imageSize.height)
    ? Math.max(0, Math.round(frame.imageSize.height))
    : 0;

  // 1. Frame resolution check (always evaluated).
  if (width < thresholds.minWidth || height < thresholds.minHeight) {
    addIssue('LOW_RESOLUTION', 'blocking');
  }

  // 2. Lighting check (evaluated when pixel lighting metrics were sampled).
  let lightingEvaluated = false;
  let meanBrightness: number | null = null;
  let contrastStdDev: number | null = null;

  if (
    lighting &&
    Number.isFinite(lighting.meanBrightness) &&
    Number.isFinite(lighting.contrastStdDev)
  ) {
    lightingEvaluated = true;
    meanBrightness = round(Math.max(0, Math.min(255, lighting.meanBrightness)), 2);
    contrastStdDev = round(Math.max(0, lighting.contrastStdDev), 2);

    if (meanBrightness < thresholds.minBrightnessUnusable) {
      addIssue('TOO_DARK', 'blocking');
    } else if (meanBrightness < thresholds.minBrightnessWarn) {
      addIssue('LOW_LIGHT', 'warning');
    } else if (meanBrightness > thresholds.maxBrightnessUnusable) {
      addIssue('OVEREXPOSED', 'blocking');
    } else if (meanBrightness > thresholds.maxBrightnessWarn) {
      addIssue('BRIGHT_FRAME', 'warning');
    }

    if (contrastStdDev < thresholds.minContrastUnusable) {
      addIssue('LOW_CONTRAST', 'blocking');
    } else if (contrastStdDev < thresholds.minContrastWarn) {
      addIssue('LIMITED_CONTRAST', 'warning');
    }
  }

  // 3. Camera view compatibility.
  let cameraPositionEvaluated = false;
  if (mode === 'seated' && frame.view !== 'front') {
    cameraPositionEvaluated = true;
    addIssue('UNSUPPORTED_CAMERA_VIEW', 'blocking');
  }

  // 4. Person visibility, coverage, and camera position from landmarks.
  let personVisibility: PersonVisibilityStatus = 'NOT_DETECTED';
  let visibleLandmarkRatio: number | null = 0;
  let shoulderSpanRatio: number | null = null;
  let horizontalCenterOffset: number | null = null;
  let noseY: number | null = null;
  let shoulderMidY: number | null = null;

  const detected = frame.status === 'detected' && frame.landmarks.length >= 33;

  if (!detected) {
    addIssue('NO_PERSON_DETECTED', 'blocking');
  } else {
    personVisibility = 'DETECTED';
    const visibleCount = frame.landmarks.filter(
      (point) =>
        isFinitePoint(point) &&
        point.visibility >= thresholds.minLandmarkVisibility &&
        isInFrame(point),
    ).length;
    visibleLandmarkRatio = round(visibleCount / frame.landmarks.length, 4);

    const nose = frame.landmarks[NOSE];
    const leftShoulder = frame.landmarks[LEFT_SHOULDER];
    const rightShoulder = frame.landmarks[RIGHT_SHOULDER];

    const requiredSeated = [nose, leftShoulder, rightShoulder];
    const hasValidPoint = (point: Landmark | undefined) =>
      isFinitePoint(point) &&
      point.visibility >= thresholds.minLandmarkVisibility &&
      isInFrame(point);

    if (mode === 'seated' || frame.view === 'front') {
      const anyClipped = requiredSeated.some(
        (point) =>
          isFinitePoint(point) &&
          point.visibility >= thresholds.minLandmarkVisibility &&
          !isInFrame(point),
      );
      const anyOccluded = requiredSeated.some(
        (point) => !isFinitePoint(point) || point.visibility < thresholds.minLandmarkVisibility,
      );

      if (anyClipped) {
        addIssue('SUBJECT_CLIPPED', 'blocking');
      }
      if (anyOccluded) {
        addIssue('REQUIRED_LANDMARKS_OCCLUDED', 'blocking');
      }
      if (
        !anyClipped &&
        !anyOccluded &&
        requiredSeated.some(
          (point) => isFinitePoint(point) && point.visibility < thresholds.warnLandmarkVisibility,
        )
      ) {
        addIssue('LOW_LANDMARK_CONFIDENCE', 'warning');
      }

      if (!anyClipped && !anyOccluded && requiredSeated.every((point) => isFinitePoint(point))) {
        if (requiredSeated.some((point) => isNearEdge(point, thresholds.edgeMargin))) {
          addIssue('NEAR_FRAME_EDGE', 'warning');
        }
      }
    } else {
      // Full-body side view: require nose and at least one visible shoulder inside the frame.
      const shoulders = [leftShoulder, rightShoulder];
      const anyShoulderValid = shoulders.some(hasValidPoint);
      const noseValid = hasValidPoint(nose);
      const anyClipped =
        (isFinitePoint(nose) &&
          nose.visibility >= thresholds.minLandmarkVisibility &&
          !isInFrame(nose)) ||
        (!anyShoulderValid &&
          shoulders.some(
            (point) =>
              isFinitePoint(point) &&
              point.visibility >= thresholds.minLandmarkVisibility &&
              !isInFrame(point),
          ));
      if (anyClipped) {
        addIssue('SUBJECT_CLIPPED', 'blocking');
      }
      if (!noseValid || !anyShoulderValid) {
        addIssue('REQUIRED_LANDMARKS_OCCLUDED', 'blocking');
      }
    }

    if (mode === 'full_body') {
      const lowerGroups =
        frame.view === 'front'
          ? [
              [frame.landmarks[LEFT_HIP]],
              [frame.landmarks[RIGHT_HIP]],
              [frame.landmarks[LEFT_KNEE]],
              [frame.landmarks[RIGHT_KNEE]],
              [frame.landmarks[LEFT_ANKLE]],
              [frame.landmarks[RIGHT_ANKLE]],
            ]
          : [
              [frame.landmarks[LEFT_HIP], frame.landmarks[RIGHT_HIP]],
              [frame.landmarks[LEFT_KNEE], frame.landmarks[RIGHT_KNEE]],
              [frame.landmarks[LEFT_ANKLE], frame.landmarks[RIGHT_ANKLE]],
            ];

      const fullBodyComplete = lowerGroups.every((group) => group.some(hasValidPoint));
      if (!fullBodyComplete) {
        addIssue('FULL_BODY_NOT_IN_FRAME', 'warning');
      }
    }

    // Geometry-derived frame coverage & camera position checks when front-view landmarks are usable.
    if (
      frame.view === 'front' &&
      hasValidPoint(nose) &&
      hasValidPoint(leftShoulder) &&
      hasValidPoint(rightShoulder) &&
      width > 0 &&
      height > 0
    ) {
      cameraPositionEvaluated = true;

      const shoulderDxPx = (rightShoulder.x - leftShoulder.x) * width;
      const shoulderDyPx = (rightShoulder.y - leftShoulder.y) * height;
      const shoulderSpanPx = Math.hypot(shoulderDxPx, shoulderDyPx);
      shoulderSpanRatio = round(shoulderSpanPx / width, 4);

      const midX = (leftShoulder.x + rightShoulder.x) / 2;
      const midY = (leftShoulder.y + rightShoulder.y) / 2;
      horizontalCenterOffset = round(midX - 0.5, 4);
      noseY = round(nose.y, 4);
      shoulderMidY = round(midY, 4);

      // Distance / framing coverage checks (calibrated for seated monitoring; full_body allows smaller shoulder spans).
      if (mode === 'seated') {
        if (shoulderSpanRatio < thresholds.minShoulderSpanUnusable) {
          addIssue('SUBJECT_TOO_FAR', 'blocking');
        } else if (shoulderSpanRatio < thresholds.minShoulderSpanWarn) {
          addIssue('SUBJECT_TOO_FAR', 'warning');
        } else if (shoulderSpanRatio > thresholds.maxShoulderSpanUnusable) {
          addIssue('SUBJECT_TOO_CLOSE', 'blocking');
        } else if (shoulderSpanRatio > thresholds.maxShoulderSpanWarn) {
          addIssue('SUBJECT_TOO_CLOSE', 'warning');
        }
      } else if (shoulderSpanRatio > thresholds.maxShoulderSpanUnusable) {
        addIssue('SUBJECT_TOO_CLOSE', 'blocking');
      } else if (shoulderSpanRatio > thresholds.maxShoulderSpanWarn) {
        addIssue('SUBJECT_TOO_CLOSE', 'warning');
      }

      // Horizontal centering check.
      const absCenterOffset = Math.abs(horizontalCenterOffset);
      if (absCenterOffset > thresholds.maxHorizontalOffsetUnusable) {
        addIssue('SUBJECT_OFF_CENTER', 'blocking');
      } else if (absCenterOffset > thresholds.maxHorizontalOffsetWarn) {
        addIssue('SUBJECT_OFF_CENTER', 'warning');
      }

      // Vertical camera placement and orientation.
      if (nose.y >= midY) {
        addIssue('CAMERA_ANGLE_INVERTED', 'blocking');
      } else {
        if (nose.y < thresholds.minNoseY) {
          addIssue('CAMERA_TOO_LOW', 'warning');
        } else if (nose.y > thresholds.maxNoseY || midY > thresholds.maxShoulderMidY) {
          addIssue('CAMERA_TOO_HIGH', 'warning');
        }

        // Oblique angle / turned sideways check (aspect-ratio invariant in pixel space).
        const headToShoulderPx = (midY - nose.y) * height;
        const horizontalShoulderPx = Math.abs(shoulderDxPx);
        if (headToShoulderPx > 0) {
          const aspectRatio = horizontalShoulderPx / headToShoulderPx;
          if (aspectRatio < thresholds.minFrontShoulderToHeadRatioUnusable) {
            addIssue('CAMERA_ANGLE_OBLIQUE', 'blocking');
          } else if (aspectRatio < thresholds.minFrontShoulderToHeadRatioWarn) {
            addIssue('CAMERA_ANGLE_OBLIQUE', 'warning');
          }
        }
      }

      // Extreme camera roll / tilt check.
      if (shoulderSpanPx > Number.EPSILON) {
        const shoulderAngleDeg = Math.abs(
          normalizeUnorientedAngleDeg((Math.atan2(shoulderDyPx, shoulderDxPx) * 180) / Math.PI),
        );
        if (shoulderAngleDeg > thresholds.maxCameraTiltDeg) {
          addIssue('CAMERA_TILTED', 'warning');
        }
      }
    }
  }

  // Sort blocking issues first, then warnings, in deterministic category order.
  const sortedWarnings = [...issues].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'blocking' ? -1 : 1;
    return CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  });

  const hasBlocking = sortedWarnings.some((issue) => issue.severity === 'blocking');
  const hasWarning = sortedWarnings.some((issue) => issue.severity === 'warning');
  const status: ImageQualityStatus = hasBlocking ? 'UNUSABLE' : hasWarning ? 'DEGRADED' : 'USABLE';

  return {
    schemaVersion: '0.1.0-draft',
    timestampMs:
      Number.isFinite(frame.timestampMs) && frame.timestampMs >= 0 ? frame.timestampMs : 0,
    mode,
    view: frame.view,
    status,
    suitableForAssessment: status !== 'UNUSABLE',
    personVisibility,
    visibleLandmarkRatio,
    checks: {
      personVisibility: summarizeCategory('person_visibility', sortedWarnings, true),
      frameCoverage: summarizeCategory('frame_coverage', sortedWarnings, true),
      lighting: summarizeCategory('lighting', sortedWarnings, lightingEvaluated),
      cameraPosition: summarizeCategory('camera_position', sortedWarnings, cameraPositionEvaluated),
    },
    metrics: {
      width,
      height,
      meanBrightness,
      contrastStdDev,
      shoulderSpanRatio,
      horizontalCenterOffset,
      noseY,
      shoulderMidY,
    },
    reasons: sortedWarnings.map((issue) => issue.code),
    warnings: sortedWarnings,
    disclaimer: NON_MEDICAL_QUALITY_DISCLAIMER,
  };
}
