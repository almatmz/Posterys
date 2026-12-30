import type { PoseFrame } from '../../../../../contracts/types';

export const FULL_BODY_PIPELINE = 'posterys-full-body-2d/0.1.0';
export const FULL_BODY_DEFINITIONS = {
  shoulderTilt: 'deg',
  pelvicTilt: 'deg',
  torsoLean: 'deg',
  leftElbow: 'deg',
  rightElbow: 'deg',
  leftKnee: 'deg',
  rightKnee: 'deg',
  leftFootPitch: 'deg',
  rightFootPitch: 'deg',
} as const;

export type FullBodyKey = keyof typeof FULL_BODY_DEFINITIONS;
export type FullBodyMeasurement = {
  key: FullBodyKey;
  value: number | null;
  unit: 'deg';
  available: boolean;
  reason: string | null;
};
export interface FullBodyResult {
  version: typeof FULL_BODY_PIPELINE;
  view: PoseFrame['view'];
  timestampMs: number;
  status: 'AVAILABLE' | 'PARTIAL' | 'NO_DATA';
  measurements: FullBodyMeasurement[];
}

type Point = { x: number; y: number };
const EPS = 1e-6;
const degrees = (radians: number) => (radians * 180) / Math.PI;
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lineTilt = (a: Point, b: Point) => {
  if (Math.hypot(b.x - a.x, b.y - a.y) < EPS) return null;
  const angle = degrees(Math.atan2(b.y - a.y, b.x - a.x));
  return ((((angle + 90) % 180) + 180) % 180) - 90;
};
const jointAngle = (a: Point, joint: Point, b: Point) => {
  const u = { x: a.x - joint.x, y: a.y - joint.y };
  const v = { x: b.x - joint.x, y: b.y - joint.y };
  const denominator = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  if (denominator < EPS) return null;
  return degrees(Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / denominator))));
};

/** Descriptive image-plane measurements. These do not diagnose posture or estimate 3D angles. */
export function analyzeFullBody(frame: PoseFrame, minVisibility = 0.6): FullBodyResult {
  if (!Number.isFinite(minVisibility) || minVisibility < 0 || minVisibility > 1) {
    throw new RangeError('minVisibility must be between 0 and 1');
  }
  const { width, height } = frame.imageSize;
  const validFrame =
    frame.status === 'detected' &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0;
  const point = (index: number): Point | null => {
    const p = frame.landmarks[index];
    if (
      !validFrame ||
      !p ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      !Number.isFinite(p.visibility) ||
      p.visibility < minVisibility ||
      p.x < 0 ||
      p.x > 1 ||
      p.y < 0 ||
      p.y > 1
    )
      return null;
    return { x: p.x * width, y: p.y * height };
  };
  const measurements: FullBodyMeasurement[] = [];
  function add(
    key: FullBodyKey,
    indices: number[],
    calculate: (...points: Point[]) => number | null,
    requiredView?: PoseFrame['view'],
  ) {
    const points = indices.map(point);
    let reason: string | null = !validFrame
      ? 'POSE_OR_IMAGE_UNAVAILABLE'
      : requiredView && frame.view !== requiredView
        ? requiredView === 'side'
          ? 'SIDE_VIEW_REQUIRED'
          : 'FRONT_VIEW_REQUIRED'
        : points.some((p) => !p)
          ? 'LANDMARKS_UNAVAILABLE'
          : null;
    const value = reason ? null : calculate(...(points as Point[]));
    if (value === null && !reason) reason = 'DEGENERATE_GEOMETRY';
    measurements.push({ key, value, unit: 'deg', available: value !== null, reason });
  }
  add('shoulderTilt', [11, 12], lineTilt, 'front');
  add('pelvicTilt', [23, 24], lineTilt, 'front');
  add(
    'torsoLean',
    [11, 12, 23, 24],
    (ls, rs, lh, rh) => {
      const shoulders = midpoint(ls, rs),
        hips = midpoint(lh, rh);
      const dx = shoulders.x - hips.x,
        dy = hips.y - shoulders.y;
      if (Math.hypot(dx, dy) < EPS) return null;
      return degrees(Math.atan2(dx, dy));
    },
    'front',
  );
  add('leftElbow', [11, 13, 15], jointAngle);
  add('rightElbow', [12, 14, 16], jointAngle);
  // Side-view joint angles and foot pitch are still 2D projections.
  add('leftKnee', [23, 25, 27], jointAngle, 'side');
  add('rightKnee', [24, 26, 28], jointAngle, 'side');
  add(
    'leftFootPitch',
    [29, 31],
    (heel, toe) => {
      const tilt = lineTilt(heel, toe);
      return tilt === null ? null : Math.abs(tilt);
    },
    'side',
  );
  add(
    'rightFootPitch',
    [30, 32],
    (heel, toe) => {
      const tilt = lineTilt(heel, toe);
      return tilt === null ? null : Math.abs(tilt);
    },
    'side',
  );
  const count = measurements.filter((m) => m.available).length;
  const applicable = measurements.filter(
    (m) => m.reason !== 'SIDE_VIEW_REQUIRED' && m.reason !== 'FRONT_VIEW_REQUIRED',
  ).length;
  return {
    version: FULL_BODY_PIPELINE,
    view: frame.view,
    timestampMs: frame.timestampMs,
    status: count === 0 ? 'NO_DATA' : count === applicable ? 'AVAILABLE' : 'PARTIAL',
    measurements,
  };
}
