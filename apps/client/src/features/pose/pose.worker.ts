import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { View } from '../../../../../contracts/types';
import { makePoseFrame } from './pose-frame';

let landmarker: PoseLandmarker | null = null;
type Request =
  | { id: number; type: 'init'; assetRoot: string }
  | {
      id: number;
      type: 'detect';
      bitmap: ImageBitmap;
      timestampMs: number;
      view: View;
      source: 'camera' | 'sample';
    };

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    if (data.type === 'init') {
      const vision = await FilesetResolver.forVisionTasks(
        // FilesetResolver adds the separator before each WASM filename itself.
        // Keep this base path slash-free to avoid requesting `wasm//file.js`.
        new URL('wasm', data.assetRoot).href,
        true,
      );
      landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: new URL('pose_landmarker_lite.task', data.assetRoot).href,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputSegmentationMasks: false,
      });
      self.postMessage({ id: data.id, type: 'ready' });
    } else {
      if (!landmarker) throw new Error('Pose runtime is not initialized');
      const result = landmarker.detectForVideo(data.bitmap, data.timestampMs);
      self.postMessage({
        id: data.id,
        type: 'result',
        frame: makePoseFrame(
          result,
          data.timestampMs,
          data.bitmap.width,
          data.bitmap.height,
          data.view,
          data.source,
        ),
      });
    }
  } catch (error) {
    self.postMessage({
      id: data.id,
      type: 'error',
      message: error instanceof Error ? error.message : 'Pose processing failed',
    });
  } finally {
    if (data.type === 'detect') data.bitmap.close();
  }
};
