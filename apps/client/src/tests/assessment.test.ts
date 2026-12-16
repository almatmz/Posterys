import { describe, expect, it } from 'vitest';
import type { PoseFrame } from '../../../../contracts/types';
import { calculatePostureGeometry } from '../features/assessment/geometry';
import { CalibrationCollector } from '../features/assessment/calibration';
import { analyzePosture } from '../features/assessment/analyzer';

function frontFrame(): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 1,
  }));
  landmarks[0] = { x: 0.5, y: 0.3, z: 0, visibility: 1 };
  landmarks[11] = { x: 0.3, y: 0.5, z: 0, visibility: 1 };
  landmarks[12] = { x: 0.7, y: 0.5, z: 0, visibility: 1 };
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs: 0,
    view: 'front',
    source: 'camera',
    imageSize: { width: 1280, height: 720 },
    captureStatus: 'streaming',
    status: 'detected',
    landmarks,
    worldLandmarks: landmarks.map((point) => ({ ...point })),
    pipeline: { name: 'test', version: '1', model: 'fixture' },
  };
}

describe('front-view assessment', () => {
  it('calculates geometry and compares against a reference', () => {
    const frame = frontFrame();
    const reference = {
      shoulderLineAngleDeg: 0,
      headHorizontalOffset: 0,
      headVerticalGap: 0.28125,
    };
    expect(calculatePostureGeometry(frame).headVerticalGap).toBeCloseTo(0.28125);
    expect(analyzePosture(frame, reference).state).toBe('WITHIN_REFERENCE');
    frame.landmarks[0].x = 0.65;
    expect(analyzePosture(frame, reference).reasons).toEqual(['HEAD_HORIZONTAL_OFFSET_EXCEEDED']);
  });

  it('reports missing input and unsupported views as no data', () => {
    const frame = frontFrame();
    frame.landmarks[0].visibility = 0;
    const reference = {
      shoulderLineAngleDeg: 0,
      headHorizontalOffset: 0,
      headVerticalGap: 0.28125,
    };
    expect(analyzePosture(frame, reference).state).toBe('NO_DATA');
    expect(analyzePosture({ ...frame, view: 'side' }, reference).reasons).toEqual([
      'FRONT_VIEW_REQUIRED',
    ]);
    expect(analyzePosture(frontFrame(), null).reasons).toEqual(['REFERENCE_NOT_READY']);
  });

  it('collects a stable reference and resets on missing observations', () => {
    const collector = new CalibrationCollector({ minimumSamples: 3, minimumDurationMs: 200 });
    const geometry = { shoulderLineAngleDeg: 0, headHorizontalOffset: 0, headVerticalGap: 0.5 };
    expect(collector.addObservation(geometry, 0).status).toBe('collecting');
    expect(collector.addObservation({ ...geometry, headVerticalGap: null }, 50).status).toBe(
      'collecting',
    );
    expect(collector.addObservation(geometry, 100).status).toBe('collecting');
    expect(collector.addObservation(geometry, 200).status).toBe('collecting');
    const update = collector.addObservation(geometry, 300);
    expect(update.status).toBe('ready');
    if (update.status === 'ready') expect(update.reference.headVerticalGap).toBeCloseTo(0.5);
  });
});
