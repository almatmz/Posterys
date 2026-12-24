import { useCallback, useEffect, useState } from 'react';
import type { AssessmentResult, PoseFrame } from '../../../../../contracts/types';
import {
  CalibrationCollector,
  DEFAULT_CALIBRATION_CONFIG,
  type CalibrationReference,
  type CalibrationUpdate,
} from './calibration';
import { calculatePostureGeometry } from './geometry';
import { LivePostureAnalyzer, type Sensitivity } from './smoothing';

export type CalibrationState = { status: 'idle' } | CalibrationUpdate;
const IDLE_CALIBRATION: CalibrationState = { status: 'idle' };

/** Connects live pose frames to calibration and filtered posture analysis. */
export function useAssessment(frame: PoseFrame | null, sensitivity: Sensitivity = 'normal') {
  const [collector] = useState(() => new CalibrationCollector());
  const [analyzer] = useState(() => new LivePostureAnalyzer());
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationState>(IDLE_CALIBRATION);
  const [reference, setReference] = useState<CalibrationReference | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  useEffect(() => {
    if (!isCalibrating || !frame) return;
    const update = collector.addObservation(calculatePostureGeometry(frame), frame.timestampMs);
    setCalibration(update);
    if (update.status === 'ready') {
      setReference(update.reference);
      setIsCalibrating(false);
    }
  }, [collector, frame, isCalibrating]);

  useEffect(() => {
    analyzer.reset();
  }, [analyzer, reference, sensitivity]);

  useEffect(() => {
    if (!frame || frame.source !== 'camera') {
      analyzer.reset();
      setResult(null);
      return;
    }
    setResult(analyzer.analyze(frame, reference, sensitivity));
  }, [analyzer, frame, reference, sensitivity]);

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
