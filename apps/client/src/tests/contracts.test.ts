import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import schema from '../../../../contracts/posterys.schema.json';
import events from '../../../../fixtures/camera-events.json';
import noData from '../../../../fixtures/assessment-no-data.json';
import session from '../../../../fixtures/session-summary.json';
import sessionCreate from '../../../../fixtures/session-create.json';
import pose from '../../../../fixtures/pose-front.json';
import qualityUsable from '../../../../fixtures/frame-quality-usable.json';
import qualityUnusable from '../../../../fixtures/frame-quality-unusable.json';
import { makePoseFrame } from '../features/pose/pose-frame';
import { evaluateFrameQuality } from '../features/quality/frame-quality';
import type { Landmark, PoseFrame } from '../../../../contracts/types';

const ajv = new Ajv({ allErrors: true, strict: false, strictNumbers: true });
ajv.addSchema(schema);
const validate = (name: string, input: unknown) => {
  const check = ajv.compile({ $ref: `${schema.$id}#/definitions/${name}` });
  return check(input);
};

describe('shared draft contracts', () => {
  it('validates every integration fixture', () => {
    expect(events.every((event) => validate('cameraEvent', event))).toBe(true);
    expect(validate('poseFrame', pose)).toBe(true);
    expect(validate('assessmentResult', noData)).toBe(true);
    expect(validate('sessionSummary', session)).toBe(true);
    expect(validate('sessionCreate', sessionCreate)).toBe(true);
    expect(validate('frameQualityAssessment', qualityUsable)).toBe(true);
    expect(validate('frameQualityAssessment', qualityUnusable)).toBe(true);
  });
  it('validates the actual inference adapter output', () => {
    const result = {
      landmarks: [pose.landmarks as Landmark[]],
      worldLandmarks: [pose.worldLandmarks as Landmark[]],
    };
    expect(validate('poseFrame', makePoseFrame(result, 100, 1280, 720, 'front', 'camera'))).toBe(
      true,
    );
    expect(
      validate(
        'poseFrame',
        makePoseFrame({ landmarks: [], worldLandmarks: [] }, 200, 1280, 720, 'side', 'sample'),
      ),
    ).toBe(true);
  });
  it('validates frame-quality evaluator output and rejects inconsistent suitability flags', () => {
    const evaluated = evaluateFrameQuality(pose as PoseFrame, {
      mode: 'seated',
      lighting: { meanBrightness: 128, contrastStdDev: 42 },
    });
    expect(validate('frameQualityAssessment', evaluated)).toBe(true);
    expect(
      validate('frameQualityAssessment', {
        ...qualityUnusable,
        suitableForAssessment: true,
      }),
    ).toBe(false);
    expect(
      validate('frameQualityAssessment', {
        ...qualityUsable,
        suitableForAssessment: false,
      }),
    ).toBe(false);
  });
  it('rejects missing points, non-finite coordinates and false zero measurements', () => {
    expect(validate('poseFrame', { ...pose, landmarks: pose.landmarks.slice(1) })).toBe(false);
    expect(
      validate('poseFrame', {
        ...pose,
        landmarks: pose.landmarks.map((point, i) => (i === 0 ? { ...point, x: Infinity } : point)),
      }),
    ).toBe(false);
    expect(
      validate('assessmentResult', {
        ...noData,
        measurements: [{ key: 'tilt', value: 0, unit: 'deg', available: false }],
      }),
    ).toBe(false);
    expect(validate('poseFrame', { ...pose, status: 'no_pose' })).toBe(false);
  });
});

describe('session request contracts', () => {
  it('accepts summaries only and rejects invalid counters', () => {
    expect(validate('sessionCreate', { mode: 'seated', pipelineVersion: 'test' })).toBe(true);
    expect(validate('sessionCreate', { ...sessionCreate, clientRequestId: '' })).toBe(false);
    expect(validate('sessionCreate', { ...sessionCreate, clientRequestId: 'a'.repeat(129) })).toBe(false);
    expect(validate('sessionCreate', { mode: 'seated', pipelineVersion: 'test', frame: [] })).toBe(false);
    expect(validate('sessionFinish', { assessedMs: 1200, unknownMs: 300, deviationCount: 1 })).toBe(true);
    expect(validate('sessionFinish', { assessedMs: -1, unknownMs: 0, deviationCount: 0 })).toBe(false);
  });
});
