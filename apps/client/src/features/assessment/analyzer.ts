import type { AssessmentResult, PoseFrame } from '../../../../../contracts/types';
import type { CalibrationReference } from './calibration';
import { assessmentPipelineVersion } from './pipeline';
import {
  calculatePostureGeometry,
  unorientedAngleDifferenceDeg,
  type PostureGeometry,
} from './geometry';

export interface AssessmentThresholds {
  shoulderAngleChangeDeg: number;
  headHorizontalChange: number;
  headVerticalChange: number;
}

// Proposed values from the project notes; they still need evaluation.
export const DEFAULT_ASSESSMENT_THRESHOLDS: AssessmentThresholds = {
  shoulderAngleChangeDeg: 6,
  headHorizontalChange: 0.12,
  headVerticalChange: 0.15,
};

function toMeasurements(geometry: PostureGeometry) {
  return [
    {
      key: 'shoulderLineAngleDeg',
      value: geometry.shoulderLineAngleDeg,
      unit: 'deg',
      available: geometry.shoulderLineAngleDeg !== null,
    },
    {
      key: 'headHorizontalOffset',
      value: geometry.headHorizontalOffset,
      unit: 'shoulder_spans',
      available: geometry.headHorizontalOffset !== null,
    },
    {
      key: 'headVerticalGap',
      value: geometry.headVerticalGap,
      unit: 'shoulder_spans',
      available: geometry.headVerticalGap !== null,
    },
  ];
}

function hasCompleteGeometry(geometry: PostureGeometry): geometry is CalibrationReference {
  return (
    typeof geometry.shoulderLineAngleDeg === 'number' &&
    Number.isFinite(geometry.shoulderLineAngleDeg) &&
    typeof geometry.headHorizontalOffset === 'number' &&
    Number.isFinite(geometry.headHorizontalOffset) &&
    typeof geometry.headVerticalGap === 'number' &&
    Number.isFinite(geometry.headVerticalGap)
  );
}

function makeResult(
  frame: PoseFrame,
  state: AssessmentResult['state'],
  geometry: PostureGeometry,
  reasons: string[],
): AssessmentResult {
  return {
    schemaVersion: frame.schemaVersion,
    timestampMs: frame.timestampMs,
    state,
    measurements: toMeasurements(geometry),
    reasons,
    pipelineVersion: assessmentPipelineVersion(frame.pipeline),
  };
}

/**
 * Compare one front-view frame with the user's selected calibration reference.
 * This is an experimental, geometry-based signal, not a medical assessment.
 */
export function analyzePosture(
  frame: PoseFrame,
  reference: CalibrationReference | null,
  thresholds: AssessmentThresholds = DEFAULT_ASSESSMENT_THRESHOLDS,
): AssessmentResult {
  return analyzeGeometry(frame, reference, calculatePostureGeometry(frame), thresholds);
}

/** Classify supplied geometry; the live path may use temporally filtered values. */
export function analyzeGeometry(
  frame: PoseFrame,
  reference: CalibrationReference | null,
  geometry: PostureGeometry,
  thresholds: AssessmentThresholds = DEFAULT_ASSESSMENT_THRESHOLDS,
): AssessmentResult {
  if (frame.status !== 'detected') {
    return makeResult(frame, 'NO_DATA', geometry, ['POSE_NOT_DETECTED']);
  }

  if (frame.view !== 'front') {
    return makeResult(frame, 'NO_DATA', geometry, ['FRONT_VIEW_REQUIRED']);
  }

  if (!reference) {
    return makeResult(frame, 'NO_DATA', geometry, ['REFERENCE_NOT_READY']);
  }

  if (!hasCompleteGeometry(geometry)) {
    return makeResult(frame, 'NO_DATA', geometry, ['REQUIRED_MEASUREMENTS_MISSING']);
  }

  const shoulderAngleChange = Math.abs(
    unorientedAngleDifferenceDeg(geometry.shoulderLineAngleDeg, reference.shoulderLineAngleDeg),
  );
  const horizontalHeadChange = Math.abs(
    geometry.headHorizontalOffset - reference.headHorizontalOffset,
  );
  const verticalHeadChange = Math.abs(geometry.headVerticalGap - reference.headVerticalGap);

  // Keep the reason order aligned with the project notes: report the first
  // exceeded condition, while still returning all current measurements.
  if (shoulderAngleChange > thresholds.shoulderAngleChangeDeg) {
    return makeResult(frame, 'DEVIATION', geometry, ['SHOULDER_ANGLE_EXCEEDED']);
  }

  if (horizontalHeadChange > thresholds.headHorizontalChange) {
    return makeResult(frame, 'DEVIATION', geometry, ['HEAD_HORIZONTAL_OFFSET_EXCEEDED']);
  }

  if (verticalHeadChange > thresholds.headVerticalChange) {
    return makeResult(frame, 'DEVIATION', geometry, ['HEAD_VERTICAL_GAP_EXCEEDED']);
  }

  return makeResult(frame, 'WITHIN_REFERENCE', geometry, []);
}
