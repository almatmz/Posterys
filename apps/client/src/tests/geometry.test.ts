import { describe, expect, it } from 'vitest';
import type { PoseFrame } from '../../../../contracts/types';
import { calculatePostureGeometry } from '../features/assessment/geometry';
import { analyzePosture } from '../features/assessment/analyzer';

function pixelFrame(width = 640, height = 480): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 1,
  }));
  const points = [
    { index: 0, x: 360, y: 120 },
    { index: 11, x: 160, y: 240 },
    { index: 12, x: 480, y: 280 },
  ];
  for (const point of points) {
    landmarks[point.index] = { x: point.x / width, y: point.y / height, z: 0, visibility: 1 };
  }
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs: 1000,
    view: 'front',
    source: 'camera',
    imageSize: { width, height },
    captureStatus: 'streaming',
    status: 'detected',
    landmarks,
    worldLandmarks: landmarks.map((point) => ({ ...point })),
    pipeline: { name: 'geometry-test', version: '1', model: 'fixture' },
  };
}

const unavailable = {
  shoulderLineAngleDeg: null,
  headHorizontalOffset: null,
  headVerticalGap: null,
};

describe('image-space posture geometry', () => {
  it('uses pixel geometry for the known rectangular-frame regression', () => {
    const frame = pixelFrame(1280, 720);
    frame.landmarks[0] = { x: 0.5, y: 0.2, z: 0, visibility: 1 };
    frame.landmarks[11] = { x: 0.3, y: 0.4, z: 0, visibility: 1 };
    frame.landmarks[12] = { x: 0.7, y: 0.5, z: 0, visibility: 1 };

    const result = calculatePostureGeometry(frame);
    expect(result.shoulderLineAngleDeg).toBeCloseTo(8.0047288573, 8);
    expect(result.headHorizontalOffset).toBeCloseTo(0, 8);
    expect(result.headVerticalGap).toBeCloseTo(180 / Math.hypot(512, 72), 8);
  });

  it.each([
    [640, 480],
    [1280, 720],
    [720, 1280],
    [640, 640],
  ])('preserves the same pixel-space pose in a %i × %i frame', (width, height) => {
    const result = calculatePostureGeometry(pixelFrame(width, height));
    // The shoulders are 320 px apart horizontally and 40 px apart vertically.
    // The nose is 40 px right and 140 px above their midpoint.
    expect(result.shoulderLineAngleDeg).toBeCloseTo(7.1250163489, 8);
    expect(result.headHorizontalOffset).toBeCloseTo(0.1240347346, 8);
    expect(result.headVerticalGap).toBeCloseTo(0.4341215711, 8);
  });

  it('preserves angles and shoulder-span ratios under uniform image scaling', () => {
    const frame = pixelFrame();
    const original = calculatePostureGeometry(frame);
    const scaled = calculatePostureGeometry({ ...frame, imageSize: { width: 1280, height: 960 } });
    expect(scaled.shoulderLineAngleDeg).toBeCloseTo(original.shoulderLineAngleDeg!, 8);
    expect(scaled.headHorizontalOffset).toBeCloseTo(original.headHorizontalOffset!, 8);
    expect(scaled.headVerticalGap).toBeCloseTo(original.headVerticalGap!, 8);
  });

  it.each([
    [0, 480],
    [640, 0],
    [-1, 480],
    [640, -1],
    [NaN, 480],
    [640, NaN],
    [Infinity, 480],
    [640, Infinity],
  ])('returns unavailable geometry for invalid image dimensions %s × %s', (width, height) => {
    const frame = pixelFrame();
    frame.imageSize = { width, height };
    expect(calculatePostureGeometry(frame)).toEqual(unavailable);
  });

  it('returns NO_DATA rather than classifying an invalid-sized frame', () => {
    const frame = pixelFrame();
    frame.imageSize.width = 0;
    const result = analyzePosture(frame, {
      shoulderLineAngleDeg: 7.1250163489,
      headHorizontalOffset: 0.1240347346,
      headVerticalGap: 0.4341215711,
    });
    expect(result.state).toBe('NO_DATA');
    expect(result.reasons).toEqual(['REQUIRED_MEASUREMENTS_MISSING']);
    expect(
      result.measurements.every(
        (measurement) => !measurement.available && measurement.value === null,
      ),
    ).toBe(true);
  });

  it('returns unavailable geometry when both shoulders occupy the same point', () => {
    const frame = pixelFrame();
    frame.landmarks[12] = { ...frame.landmarks[11] };
    expect(calculatePostureGeometry(frame)).toEqual(unavailable);
  });

  it('keeps shoulder geometry but marks head measurements unavailable when the nose is hidden', () => {
    const frame = pixelFrame();
    frame.landmarks[0].visibility = 0;
    const result = calculatePostureGeometry(frame);
    expect(result.shoulderLineAngleDeg).toBeCloseTo(7.1250163489, 8);
    expect(result.headHorizontalOffset).toBeNull();
    expect(result.headVerticalGap).toBeNull();
  });

  it('preserves signed head offsets to the left and below the shoulder midpoint', () => {
    const frame = pixelFrame();
    frame.landmarks[0] = { x: 280 / 640, y: 400 / 480, z: 0, visibility: 1 };
    const result = calculatePostureGeometry(frame);
    expect(result.headHorizontalOffset).toBeCloseTo(-0.1240347346, 8);
    expect(result.headVerticalGap).toBeCloseTo(-0.4341215711, 8);
  });
});
