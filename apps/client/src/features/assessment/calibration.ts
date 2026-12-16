import type { PostureGeometry } from './geometry';
import {
  normalizeUnorientedAngleDeg,
  unorientedAngleDifferenceDeg,
} from './geometry';

/** A complete, user-selected starting reference for front-view monitoring. */
export interface CalibrationReference {
  shoulderLineAngleDeg: number;
  headHorizontalOffset: number;
  headVerticalGap: number;
}

export interface CalibrationConfig {
  minimumDurationMs: number;
  minimumSamples: number;
  maximumGapMs: number;
  shoulderAngleStabilityDeg: number;
  horizontalOffsetStability: number;
  verticalGapStability: number;
}

export type CalibrationResetReason =
  | 'invalid_observation'
  | 'unstable_observation'
  | 'observation_gap'
  | 'invalid_timestamp';

export type CalibrationUpdate =
  | {
      status: 'collecting';
      validSamples: number;
      elapsedMs: number;
      resetReason?: CalibrationResetReason;
    }
  | {
      status: 'ready';
      validSamples: number;
      elapsedMs: number;
      reference: CalibrationReference;
    };

// These are proposed starting values from the project requirements/design.
// They are engineering parameters, not clinically validated thresholds.
export const DEFAULT_CALIBRATION_CONFIG: CalibrationConfig = {
  minimumDurationMs: 3_000,
  minimumSamples: 15,
  maximumGapMs: 1_000,
  shoulderAngleStabilityDeg: 3,
  horizontalOffsetStability: 0.06,
  verticalGapStability: 0.08,
};

function isCompleteGeometry(
  geometry: PostureGeometry,
): geometry is CalibrationReference {
  return (
    typeof geometry.shoulderLineAngleDeg === 'number' &&
    Number.isFinite(geometry.shoulderLineAngleDeg) &&
    typeof geometry.headHorizontalOffset === 'number' &&
    Number.isFinite(geometry.headHorizontalOffset) &&
    typeof geometry.headVerticalGap === 'number' &&
    Number.isFinite(geometry.headVerticalGap)
  );
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

function makeReference(
  samples: CalibrationReference[],
): CalibrationReference {
  const angleAnchor = samples[0].shoulderLineAngleDeg;
  const unwrappedAngles = samples.map(
    (sample) =>
      angleAnchor +
      unorientedAngleDifferenceDeg(sample.shoulderLineAngleDeg, angleAnchor),
  );

  return {
    shoulderLineAngleDeg: normalizeUnorientedAngleDeg(median(unwrappedAngles)),
    headHorizontalOffset: median(
      samples.map((sample) => sample.headHorizontalOffset),
    ),
    headVerticalGap: median(
      samples.map((sample) => sample.headVerticalGap),
    ),
  };
}

/**
 * Collects stable, complete geometry observations and produces a median reference.
 * Call reset() when the user explicitly wants to calibrate again.
 */
export class CalibrationCollector {
  private readonly config: CalibrationConfig;
  private samples: CalibrationReference[] = [];
  private startedAtMs: number | null = null;
  private lastObservationAtMs: number | null = null;
  private completedReference: CalibrationReference | null = null;
  private completedElapsedMs = 0;

  constructor(config: Partial<CalibrationConfig> = {}) {
    this.config = { ...DEFAULT_CALIBRATION_CONFIG, ...config };
  }

  addObservation(
    geometry: PostureGeometry,
    timestampMs: number,
  ): CalibrationUpdate {
    if (this.completedReference) {
      return {
        status: 'ready',
        validSamples: this.samples.length,
        elapsedMs: this.completedElapsedMs,
        reference: this.completedReference,
      };
    }

    if (!Number.isFinite(timestampMs) || timestampMs < 0) {
      this.resetCandidate();
      return this.collecting(0, 'invalid_timestamp');
    }

    let resetReason: CalibrationResetReason | undefined;

    if (this.lastObservationAtMs !== null) {
      const gapMs = timestampMs - this.lastObservationAtMs;

      if (gapMs <= 0) {
        this.resetCandidate();
        resetReason = 'invalid_timestamp';
      } else if (gapMs > this.config.maximumGapMs) {
        this.resetCandidate();
        resetReason = 'observation_gap';
      }
    }

    if (!isCompleteGeometry(geometry)) {
      this.resetCandidate();
      return this.collecting(0, 'invalid_observation');
    }

    const sample: CalibrationReference = {
      ...geometry,
      shoulderLineAngleDeg: normalizeUnorientedAngleDeg(
        geometry.shoulderLineAngleDeg,
      ),
    };

    if (this.samples.length > 0 && !this.isStable(sample)) {
      this.resetCandidate();
      resetReason = 'unstable_observation';
    }

    if (this.startedAtMs === null) this.startedAtMs = timestampMs;
    this.samples.push(sample);
    this.lastObservationAtMs = timestampMs;

    const elapsedMs = timestampMs - this.startedAtMs;
    if (
      this.samples.length >= this.config.minimumSamples &&
      elapsedMs >= this.config.minimumDurationMs
    ) {
      this.completedReference = makeReference(this.samples);
      this.completedElapsedMs = elapsedMs;

      return {
        status: 'ready',
        validSamples: this.samples.length,
        elapsedMs,
        reference: this.completedReference,
      };
    }

    return this.collecting(elapsedMs, resetReason);
  }

  reset(): void {
    this.resetCandidate();
    this.completedReference = null;
    this.completedElapsedMs = 0;
  }

  private isStable(sample: CalibrationReference): boolean {
    const first = this.samples[0];

    return (
      Math.abs(
        unorientedAngleDifferenceDeg(
          sample.shoulderLineAngleDeg,
          first.shoulderLineAngleDeg,
        ),
      ) <= this.config.shoulderAngleStabilityDeg &&
      Math.abs(sample.headHorizontalOffset - first.headHorizontalOffset) <=
        this.config.horizontalOffsetStability &&
      Math.abs(sample.headVerticalGap - first.headVerticalGap) <=
        this.config.verticalGapStability
    );
  }

  private collecting(
    elapsedMs: number,
    resetReason?: CalibrationResetReason,
  ): CalibrationUpdate {
    return {
      status: 'collecting',
      validSamples: this.samples.length,
      elapsedMs,
      ...(resetReason ? { resetReason } : {}),
    };
  }

  private resetCandidate(): void {
    this.samples = [];
    this.startedAtMs = null;
    this.lastObservationAtMs = null;
  }
}
