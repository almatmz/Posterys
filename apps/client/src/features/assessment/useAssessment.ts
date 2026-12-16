import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AssessmentResult, PoseFrame } from '../../../../../contracts/types';
import {
  CalibrationCollector,
  DEFAULT_CALIBRATION_CONFIG,
  type CalibrationReference,
  type CalibrationUpdate,
} from './calibration';
import { analyzePosture } from './analyzer';
import { calculatePostureGeometry } from './geometry';

export type CalibrationState = { status: 'idle' } | CalibrationUpdate;

const IDLE_CALIBRATION: CalibrationState = { status: 'idle' };

/** Connects live pose frames to calibration and per-frame posture analysis. */
export function useAssessment(frame: PoseFrame | null) {
  const [collector] = useState(() => new CalibrationCollector());
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationState>(IDLE_CALIBRATION);
  const [reference, setReference] = useState<CalibrationReference | null>(null);

  useEffect(() => {
    if (!isCalibrating || !frame) return;

    const geometry = calculatePostureGeometry(frame);
    const update = collector.addObservation(geometry, frame.timestampMs);
    setCalibration(update);

    if (update.status === 'ready') {
      setReference(update.reference);
      setIsCalibrating(false);
    }
  }, [collector, frame, isCalibrating]);

  const startCalibration = useCallback(() => {
    collector.reset();
    setReference(null);
    setCalibration({ status: 'collecting', validSamples: 0, elapsedMs: 0 });
    setIsCalibrating(true);
  }, [collector]);

  const resetCalibration = useCallback(() => {
    collector.reset();
    setReference(null);
    setCalibration(IDLE_CALIBRATION);
    setIsCalibrating(false);
  }, [collector]);

  const result = useMemo<AssessmentResult | null>(
    () => (frame?.source === 'camera' ? analyzePosture(frame, reference) : null),
    [frame, reference],
  );

  return {
    calibration,
    calibrationConfig: DEFAULT_CALIBRATION_CONFIG,
    isCalibrating,
    reference,
    result,
    startCalibration,
    resetCalibration,
  };
}
