import { useCallback, useEffect, useState } from 'react';
import type {
  AssessmentResult,
  FrameQualityAssessment,
  PoseFrame,
} from '../../../../../contracts/types';
import {
  CalibrationCollector,
  DEFAULT_CALIBRATION_CONFIG,
  type CalibrationReference,
  type CalibrationUpdate,
} from './calibration';
import { calculatePostureGeometry, type PostureGeometry } from './geometry';
import { assessmentPipelineVersion } from './pipeline';
import { LivePostureAnalyzer, type Sensitivity } from './smoothing';

export type CalibrationState = { status: 'idle' } | CalibrationUpdate;
const IDLE_CALIBRATION: CalibrationState = { status: 'idle' };
const UNAVAILABLE_GEOMETRY: PostureGeometry = {
  shoulderLineAngleDeg: null,
  headHorizontalOffset: null,
  headVerticalGap: null,
};

function unusableQualityResult(
  frame: PoseFrame,
  quality: FrameQualityAssessment,
): AssessmentResult {
  return {
    schemaVersion: frame.schemaVersion,
    timestampMs: frame.timestampMs,
    state: 'NO_DATA',
    measurements: [
      { key: 'shoulderLineAngleDeg', value: null, unit: 'deg', available: false },
      { key: 'headHorizontalOffset', value: null, unit: 'shoulder_spans', available: false },
      { key: 'headVerticalGap', value: null, unit: 'shoulder_spans', available: false },
    ],
    reasons: quality.reasons.length > 0 ? quality.reasons : ['FRAME_QUALITY_UNUSABLE'],
    pipelineVersion: assessmentPipelineVersion(frame.pipeline),
  };
}

/** Connects live pose frames and frame-quality gates to calibration and filtered posture analysis. */
export function useAssessment(
  frame: PoseFrame | null,
  sensitivity: Sensitivity = 'normal',
  quality: FrameQualityAssessment | null = null,
) {
  const [collector] = useState(() => new CalibrationCollector());
  const [analyzer] = useState(() => new LivePostureAnalyzer());
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationState>(IDLE_CALIBRATION);
  const [reference, setReference] = useState<CalibrationReference | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  useEffect(() => {
    if (!isCalibrating || !frame) return;
    const geometry =
      quality && !quality.suitableForAssessment
        ? UNAVAILABLE_GEOMETRY
        : calculatePostureGeometry(frame);
    const update = collector.addObservation(geometry, frame.timestampMs);
    setCalibration(update);
    if (update.status === 'ready') {
      setReference(update.reference);
      setIsCalibrating(false);
    }
  }, [collector, frame, isCalibrating, quality]);

  useEffect(() => {
    analyzer.reset();
  }, [analyzer, reference, sensitivity]);

  useEffect(() => {
    if (!frame || frame.source !== 'camera') {
      analyzer.reset();
      setResult(null);
      return;
    }
    if (quality && !quality.suitableForAssessment) {
      analyzer.reset();
      setResult(unusableQualityResult(frame, quality));
      return;
    }
    setResult(analyzer.analyze(frame, reference, sensitivity));
  }, [analyzer, frame, quality, reference, sensitivity]);

  const startCalibration = useCallback(() => {
    collector.reset();
    analyzer.reset();
    setReference(null);
    setCalibration({ status: 'collecting', validSamples: 0, elapsedMs: 0 });
    setIsCalibrating(true);
  }, [collector, analyzer]);

  const resetCalibration = useCallback(() => {
    collector.reset();
    analyzer.reset();
    setReference(null);
    setCalibration(IDLE_CALIBRATION);
    setIsCalibrating(false);
  }, [collector, analyzer]);

  return {
    calibration,
    calibrationConfig: DEFAULT_CALIBRATION_CONFIG,
    isCalibrating,
    reference,
    result: frame?.source === 'camera' ? result : null,
    startCalibration,
    resetCalibration,
  };
}
