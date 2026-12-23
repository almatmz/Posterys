import { describe, expect, it } from 'vitest';
import type { AssessmentResult } from '../../../../contracts/types';
import { compareMeasurements } from '../features/assessment/measurement-comparison';

const reference = { shoulderLineAngleDeg: 89, headHorizontalOffset: 0.3, headVerticalGap: 0.7 };
function result(state: AssessmentResult['state'] = 'DEVIATION'): AssessmentResult {
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs: 10,
    state,
    pipelineVersion: 'test',
    reasons: [],
    measurements: [
      { key: 'shoulderLineAngleDeg', value: -89, unit: 'deg', available: true },
      { key: 'headHorizontalOffset', value: 0.4, unit: 'shoulder_spans', available: true },
      { key: 'headVerticalGap', value: 0.65, unit: 'shoulder_spans', available: true },
    ],
  };
}
describe('measurement display compared with the reference', () => {
  it('shows wrapped signed changes instead of absolute measurements', () => {
    const rows = compareMeasurements(result(), reference);
    expect(rows[0].delta).toBeCloseTo(2);
    expect(rows[1].delta).toBeCloseTo(0.1);
    expect(rows[2].delta).toBeCloseTo(-0.05);
    expect(rows.map((r) => r.limit)).toEqual([6, 0.12, 0.15]);
  });
  it('does not turn unavailable or uncalibrated measurements into zeros', () => {
    for (const rows of [
      compareMeasurements(null, reference),
      compareMeasurements(result(), null),
      compareMeasurements(result('NO_DATA'), reference),
    ]) {
      expect(rows.every((r) => r.delta === null)).toBe(true);
    }
  });
  it('leaves missing and non-finite values unavailable', () => {
    const value = result();
    value.measurements[0].value = Number.NaN;
    value.measurements[1].available = false;
    value.measurements.pop();
    expect(compareMeasurements(value, reference).every((r) => r.delta === null)).toBe(true);
  });
});
