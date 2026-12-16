import type { PoseFrame, View, Landmark } from '../../../../../contracts/types';

export const POSE_PIPELINE: PoseFrame['pipeline'] = {
  name: 'mediapipe-pose-landmarker',
  version: '1.4.0',
  model: 'pose_landmarker_lite/float16/1',
};

export function makePoseFrame(
  result: { landmarks: Landmark[][]; worldLandmarks: Landmark[][] },
  timestampMs: number,
  width: number,
  height: number,
  view: View,
  source: 'camera' | 'sample',
): PoseFrame {
  const landmarks = result.landmarks[0] ?? [];
  const copy = (points: Landmark[]) =>
    points.map(({ x, y, z, visibility }) => ({ x, y, z, visibility }));
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs,
    view,
    source,
    imageSize: { width, height },
    captureStatus: source === 'camera' ? 'streaming' : 'still',
    status: landmarks.length ? 'detected' : 'no_pose',
    landmarks: copy(landmarks),
    worldLandmarks: copy(result.worldLandmarks[0] ?? []),
    pipeline: { ...POSE_PIPELINE },
  };
}
