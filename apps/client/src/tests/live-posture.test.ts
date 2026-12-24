import { describe, expect, it } from 'vitest';
import type { PoseFrame } from '../../../../contracts/types';
import { calculatePostureGeometry } from '../features/assessment/geometry';
import { analyzePosture } from '../features/assessment/analyzer';
import { LivePostureAnalyzer, thresholdsFor } from '../features/assessment/smoothing';

function frame(timestampMs: number, noseX = 0.5): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  landmarks[0] = { x: noseX, y: 0.3, z: 0, visibility: 1 };
  landmarks[11] = { x: 0.3, y: 0.5, z: 0, visibility: 1 };
  landmarks[12] = { x: 0.7, y: 0.5, z: 0, visibility: 1 };
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs,
    view: 'front',
    source: 'camera',
    imageSize: { width: 1280, height: 720 },
    captureStatus: 'streaming',
    status: 'detected',
    landmarks,
    worldLandmarks: [],
    pipeline: { name: 'test', version: '1', model: 'fixture' },
  };
}
const reference = { shoulderLineAngleDeg: 0, headHorizontalOffset: 0, headVerticalGap: 0.28125 };

describe('live posture filtering', () => {
  it('uses the same geometry as the unsmoothed baseline for the first observation', () => {
    const input = frame(0);
    expect(new LivePostureAnalyzer().analyze(input, reference, 'normal')).toEqual(
      analyzePosture(input, reference),
    );
    expect(calculatePostureGeometry(input).headHorizontalOffset).toBe(0);
  });
  it('smooths a transient change and responds to sustained changes', () => {
    const analyzer = new LivePostureAnalyzer();
    analyzer.analyze(frame(0), reference, 'normal');
    expect(analyzer.analyze(frame(50, 0.65), reference, 'normal').state).toBe('WITHIN_REFERENCE');
    let result = analyzer.analyze(frame(100, 0.65), reference, 'normal');
    for (let time = 150; time <= 1000; time += 50)
      result = analyzer.analyze(frame(time, 0.65), reference, 'normal');
    expect(result.state).toBe('DEVIATION');
    expect(result.reasons).toEqual(['HEAD_HORIZONTAL_OFFSET_EXCEEDED']);
  });
  it('clears stale history on missing data, long gaps and explicit reset', () => {
    const analyzer = new LivePostureAnalyzer();
    analyzer.analyze(frame(0), reference, 'normal');
    expect(analyzer.analyze({ ...frame(50), status: 'no_pose' }, reference, 'normal').state).toBe(
      'NO_DATA',
    );
    expect(analyzer.analyze(frame(100, 0.65), reference, 'normal').state).toBe('DEVIATION');
    analyzer.analyze(frame(200, 0.65), reference, 'normal');
    expect(analyzer.analyze(frame(1301), reference, 'normal').state).toBe('WITHIN_REFERENCE');
    analyzer.reset();
    expect(analyzer.analyze(frame(1400, 0.65), reference, 'normal').state).toBe('DEVIATION');
  });
  it('changes thresholds with sensitivity and rejects unsupported views', () => {
    expect(thresholdsFor('high').shoulderAngleChangeDeg).toBeLessThan(
      thresholdsFor('normal').shoulderAngleChangeDeg,
    );
    expect(thresholdsFor('low').headHorizontalChange).toBeGreaterThan(
      thresholdsFor('normal').headHorizontalChange,
    );
    expect(
      new LivePostureAnalyzer().analyze({ ...frame(0), view: 'side' }, reference, 'normal').reasons,
    ).toEqual(['FRONT_VIEW_REQUIRED']);
  });
});
