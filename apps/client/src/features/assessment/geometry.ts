import type { Landmark, PoseFrame } from '../../../../../contracts/types';

// MediaPipe Pose Landmarker uses these landmark indices in its 33-point output.
const NOSE = 0;
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;

// Initial experimental threshold from the design notes. The team still needs
// to verify it against test inputs; it is not a validated accuracy guarantee.
export const MIN_LANDMARK_VISIBILITY = 0.6;

export interface PostureGeometry {
  /** Signed angle of the shoulder line in image pixels, in degrees. */
  shoulderLineAngleDeg: number | null;
  /** Nose offset from the shoulder midpoint, measured in shoulder spans. */
  headHorizontalOffset: number | null;
  /** Positive means the nose is above the shoulder midpoint; shoulder spans. */
  headVerticalGap: number | null;
}

const NO_MEASUREMENTS: PostureGeometry = {
  shoulderLineAngleDeg: null,
  headHorizontalOffset: null,
  headVerticalGap: null,
};

/** Normalize an unoriented line angle to the range [-90°, 90°). */
export function normalizeUnorientedAngleDeg(angleDeg: number): number {
  return ((((angleDeg + 90) % 180) + 180) % 180) - 90;
}

/** Return the shortest signed difference between two unoriented line angles. */
export function unorientedAngleDifferenceDeg(angleDeg: number, referenceDeg: number): number {
  return normalizeUnorientedAngleDeg(angleDeg - referenceDeg);
}

function visibleLandmark(
  points: Landmark[],
  index: number,
  minimumVisibility: number,
): Landmark | null {
  const point = points[index];

  if (!point) return null;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  if (!Number.isFinite(point.visibility) || point.visibility < minimumVisibility) {
    return null;
  }

  // The detector may return out-of-frame coordinates. Do not clamp them or
  // treat them as a valid visible point for these 2D measurements.
  if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return null;

  return point;
}

/**
 * Calculate first-pass front-view geometry from a MediaPipe PoseFrame.
 * Both axes are converted to image pixels before calculating angles and ratios.
 * Calibration-relative decisions belong to the analyzer; side view is unsupported.
 */
export function calculatePostureGeometry(
  frame: PoseFrame,
  minimumVisibility = MIN_LANDMARK_VISIBILITY,
): PostureGeometry {
  if (frame.status !== 'detected' || frame.view !== 'front') {
    return { ...NO_MEASUREMENTS };
  }

  const { width, height } = frame.imageSize;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ...NO_MEASUREMENTS };
  }

  const leftShoulder = visibleLandmark(frame.landmarks, LEFT_SHOULDER, minimumVisibility);
  const rightShoulder = visibleLandmark(frame.landmarks, RIGHT_SHOULDER, minimumVisibility);
  const nose = visibleLandmark(frame.landmarks, NOSE, minimumVisibility);

  if (!leftShoulder || !rightShoulder) {
    return { ...NO_MEASUREMENTS };
  }

  // Normalized x/y use different scales on rectangular images; compare pixels instead.
  const shoulderDx = (rightShoulder.x - leftShoulder.x) * width;
  const shoulderDy = (rightShoulder.y - leftShoulder.y) * height;
  const shoulderSpan = Math.hypot(shoulderDx, shoulderDy);

  if (shoulderSpan < Number.EPSILON) {
    return { ...NO_MEASUREMENTS };
  }

  const shoulderMidpointX = ((leftShoulder.x + rightShoulder.x) / 2) * width;
  const shoulderMidpointY = ((leftShoulder.y + rightShoulder.y) / 2) * height;

  return {
    shoulderLineAngleDeg: normalizeUnorientedAngleDeg(
      (Math.atan2(shoulderDy, shoulderDx) * 180) / Math.PI,
    ),
    headHorizontalOffset: nose ? (nose.x * width - shoulderMidpointX) / shoulderSpan : null,
    headVerticalGap: nose ? (shoulderMidpointY - nose.y * height) / shoulderSpan : null,
  };
}
