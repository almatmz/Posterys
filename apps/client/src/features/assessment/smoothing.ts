import type { AssessmentResult, PoseFrame } from '../../../../../contracts/types';
import {
  analyzeGeometry,
  DEFAULT_ASSESSMENT_THRESHOLDS,
  type AssessmentThresholds,
} from './analyzer';
import type { CalibrationReference } from './calibration';
import {
  calculatePostureGeometry,
  normalizeUnorientedAngleDeg,
  unorientedAngleDifferenceDeg,
  type PostureGeometry,
} from './geometry';

export type Sensitivity = 'low' | 'normal' | 'high';

// Experimental presets. Smaller thresholds make the signal more sensitive.
export function thresholdsFor(sensitivity: Sensitivity): AssessmentThresholds {
  const factor = sensitivity === 'low' ? 1.5 : sensitivity === 'high' ? 0.75 : 1;
  return {
    shoulderAngleChangeDeg: DEFAULT_ASSESSMENT_THRESHOLDS.shoulderAngleChangeDeg * factor,
    headHorizontalChange: DEFAULT_ASSESSMENT_THRESHOLDS.headHorizontalChange * factor,
    headVerticalChange: DEFAULT_ASSESSMENT_THRESHOLDS.headVerticalChange * factor,
  };
}

const MAX_GAP_MS = 1_000;
const TIME_CONSTANT_MS = 250;

/** Time-based EMA. Missing input immediately clears history and yields NO_DATA. */
export class LivePostureAnalyzer {
  private previous: (CalibrationReference & { timestampMs: number }) | null = null;

  reset() {
    this.previous = null;
  }

  analyze(
    frame: PoseFrame,
    reference: CalibrationReference | null,
    sensitivity: Sensitivity,
  ): AssessmentResult {
    const geometry = calculatePostureGeometry(frame);
    const {
      shoulderLineAngleDeg: angle,
      headHorizontalOffset: horizontal,
      headVerticalGap: vertical,
    } = geometry;
    if (!Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) {
      this.reset();
      return {
        ...analyzeGeometry(frame, reference, geometry, thresholdsFor(sensitivity)),
        state: 'NO_DATA',
        reasons: ['INVALID_TIMESTAMP'],
      };
    }
    if (!reference || angle === null || horizontal === null || vertical === null) {
      this.reset();
      return analyzeGeometry(frame, reference, geometry, thresholdsFor(sensitivity));
    }
    const previous = this.previous;
    const gap = previous ? frame.timestampMs - previous.timestampMs : 0;
    let filtered: CalibrationReference = {
      shoulderLineAngleDeg: angle,
      headHorizontalOffset: horizontal,
      headVerticalGap: vertical,
    };
    if (previous && gap > 0 && gap <= MAX_GAP_MS) {
      const alpha = 1 - Math.exp(-gap / TIME_CONSTANT_MS);
      filtered = {
        shoulderLineAngleDeg: normalizeUnorientedAngleDeg(
          previous.shoulderLineAngleDeg +
            alpha * unorientedAngleDifferenceDeg(angle, previous.shoulderLineAngleDeg),
        ),
        headHorizontalOffset:
          previous.headHorizontalOffset + alpha * (horizontal - previous.headHorizontalOffset),
        headVerticalGap: previous.headVerticalGap + alpha * (vertical - previous.headVerticalGap),
      };
    }
    this.previous = { ...filtered, timestampMs: frame.timestampMs };
    return analyzeGeometry(
      frame,
      reference,
      filtered as PostureGeometry,
      thresholdsFor(sensitivity),
    );
  }
}
