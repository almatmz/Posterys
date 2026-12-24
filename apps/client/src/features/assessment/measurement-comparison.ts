import type { AssessmentResult } from '../../../../../contracts/types';
import { DEFAULT_ASSESSMENT_THRESHOLDS, type AssessmentThresholds } from './analyzer';
import type { CalibrationReference } from './calibration';
import { unorientedAngleDifferenceDeg } from './geometry';

export function compareMeasurements(
  result: AssessmentResult | null,
  reference: CalibrationReference | null,
  thresholds: AssessmentThresholds = DEFAULT_ASSESSMENT_THRESHOLDS,
) {
  const definitions = [
    {
      key: 'shoulderLineAngleDeg' as const,
      label: 'Shoulder angle',
      limit: thresholds.shoulderAngleChangeDeg,
      unit: '°',
    },
    {
      key: 'headHorizontalOffset' as const,
      label: 'Head offset',
      limit: thresholds.headHorizontalChange,
      unit: '',
    },
    {
      key: 'headVerticalGap' as const,
      label: 'Head gap',
      limit: thresholds.headVerticalChange,
      unit: '',
    },
  ];
  return definitions.map((definition) => {
    const measurement = result?.measurements.find((item) => item.key === definition.key);
    const usable =
      result?.state !== 'NO_DATA' &&
      reference &&
      measurement?.available &&
      typeof measurement.value === 'number' &&
      Number.isFinite(measurement.value);
    const delta = usable
      ? definition.key === 'shoulderLineAngleDeg'
        ? unorientedAngleDifferenceDeg(measurement.value!, reference.shoulderLineAngleDeg)
        : measurement.value! - reference[definition.key]
      : null;
    return { ...definition, delta };
  });
}
