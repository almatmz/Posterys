import { describe, expect, it } from 'vitest';
import type { PoseFrame } from '../../../../contracts/types';
import { analyzeFullBody } from '../features/assessment/full-body';
import {
  buildFullBodyReference,
  compareFullBodyReference,
  metricDifference,
} from '../features/assessment/full-body-reference';

function frame(view: PoseFrame['view'] = 'front'): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const set = (i: number, x: number, y: number) => {
    landmarks[i] = { x, y, z: 0, visibility: 1 };
  };
  set(11, 0.3, 0.25);
  set(12, 0.7, 0.25);
  set(23, 0.35, 0.55);
  set(24, 0.65, 0.55);
  set(13, 0.3, 0.4);
  set(15, 0.45, 0.4);
  set(14, 0.7, 0.4);
  set(16, 0.7, 0.6);
  set(25, 0.35, 0.75);
  set(27, 0.55, 0.75);
  set(26, 0.65, 0.75);
  set(28, 0.65, 0.95);
  set(29, 0.5, 0.92);
  set(31, 0.65, 0.92);
  set(30, 0.5, 0.9);
  set(32, 0.6, 0.95);
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs: 0,
    view,
    source: 'fixture',
    imageSize: { width: 1000, height: 500 },
    captureStatus: 'still',
    status: 'detected',
    landmarks,
    worldLandmarks: [],
    pipeline: { name: 'test', version: '1', model: 'fixture' },
  };
}
const metric = (f: PoseFrame, key: string) =>
  analyzeFullBody(f).measurements.find((m) => m.key === key)!;

describe('full-body image-plane measurements', () => {
  it('computes front alignment and joint angles with image aspect ratio', () => {
    const f = frame();
    expect(metric(f, 'shoulderTilt').value).toBeCloseTo(0);
    expect(metric(f, 'pelvicTilt').value).toBeCloseTo(0);
    expect(metric(f, 'torsoLean').value).toBeCloseTo(0);
    expect(metric(f, 'leftElbow').value).toBeCloseTo(90);
    expect(metric(f, 'leftKnee').reason).toBe('SIDE_VIEW_REQUIRED');
  });
  it('measures side knee and foot projections', () => {
    const f = frame('side');
    expect(metric(f, 'leftKnee').value).toBeCloseTo(90);
    expect(metric(f, 'leftFootPitch').value).toBeCloseTo(0);
    expect(metric(f, 'pelvicTilt').reason).toBe('FRONT_VIEW_REQUIRED');
  });
  it('rejects missing, low visibility, out-of-frame and coincident points', () => {
    const f = frame();
    f.landmarks[23].visibility = 0.2;
    expect(metric(f, 'pelvicTilt').reason).toBe('LANDMARKS_UNAVAILABLE');
    f.landmarks[11].x = -1;
    expect(metric(f, 'shoulderTilt').available).toBe(false);
    const g = frame();
    g.landmarks[12] = { ...g.landmarks[11] };
    expect(metric(g, 'shoulderTilt').reason).toBe('DEGENERATE_GEOMETRY');
  });
  it('returns no data without a pose or valid dimensions', () => {
    const f = frame();
    f.status = 'no_pose';
    expect(analyzeFullBody(f).status).toBe('NO_DATA');
    f.status = 'detected';
    f.imageSize.width = 0;
    expect(analyzeFullBody(f).status).toBe('NO_DATA');
    expect(() => analyzeFullBody(f, NaN)).toThrow(RangeError);
  });
  it('builds stable references and rejects gaps or changing views', () => {
    const frames = Array.from({ length: 16 }, (_, i) =>
      analyzeFullBody({ ...frame(), timestampMs: i * 200 }),
    );
    const ref = buildFullBodyReference(frames)!;
    expect(ref.values.shoulderTilt).toBeCloseTo(0);
    expect(
      compareFullBodyReference(frames[0], ref).find((m) => m.key === 'shoulderTilt')?.deltaDeg,
    ).toBeCloseTo(0);
    expect(
      compareFullBodyReference(analyzeFullBody(frame('side')), ref).every(
        (m) => m.deltaDeg === null,
      ),
    ).toBe(true);
    expect(buildFullBodyReference(frames.slice(0, 3))).toBeNull();
    frames[5] = { ...frames[5], view: 'side' };
    expect(buildFullBodyReference(frames)).toBeNull();
    expect(metricDifference('shoulderTilt', -89, 89)).toBeCloseTo(2);
  });
});
