import type { PoseFrame } from '../../../../../contracts/types';
import { POSE_PIPELINE } from '../pose/pose-frame';

export function assessmentPipelineVersion(pipeline: PoseFrame['pipeline'] = POSE_PIPELINE): string {
  return `posterys-reference@0.2.0:${pipeline.name}@${pipeline.version}:${pipeline.model}`;
}
