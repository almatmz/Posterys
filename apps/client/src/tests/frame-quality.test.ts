import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import type { FrameLightingMetrics, PoseFrame } from '../../../../contracts/types';
import schema from '../../../../contracts/posterys.schema.json';
import {
  DEFAULT_FRAME_QUALITY_THRESHOLDS,
  NON_MEDICAL_QUALITY_DISCLAIMER,
  QUALITY_REASON_CATALOG,
  describeQualityReason,
  evaluateFrameQuality,
} from '../features/quality/frame-quality';
import { computeLightingMetricsFromRgba } from '../features/quality/lighting-sampler';

const ajv = new Ajv({ allErrors: true, strict: false, strictNumbers: true });
ajv.addSchema(schema);
const validateQuality = ajv.compile({
  $ref: `${schema.$id}#/definitions/frameQualityAssessment`,
});

const GOOD_LIGHTING: FrameLightingMetrics = {
  meanBrightness: 128,
  contrastStdDev: 42,
};

function makeSeatedFrame(overrides: Partial<PoseFrame> = {}): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.95,
  }));
  landmarks[0] = { x: 0.5, y: 0.25, z: 0, visibility: 0.95 };
  landmarks[11] = { x: 0.34, y: 0.45, z: 0, visibility: 0.95 };
  landmarks[12] = { x: 0.66, y: 0.45, z: 0, visibility: 0.95 };
  return {
    schemaVersion: '0.1.0-draft',
    timestampMs: 1200,
    view: 'front',
    source: 'camera',
    imageSize: { width: 1280, height: 720 },
    captureStatus: 'streaming',
    status: 'detected',
    landmarks,
    worldLandmarks: landmarks.map((point) => ({ ...point })),
    pipeline: { name: 'test', version: '1', model: 'fixture' },
    ...overrides,
  };
}

function makeSolidRgba(r: number, g: number, b: number, pixels = 64): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels * 4; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return data;
}

function makeCheckeredRgba(low: number, high: number, pixels = 64): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    const value = i % 2 === 0 ? low : high;
    data[i * 4] = value;
    data[i * 4 + 1] = value;
    data[i * 4 + 2] = value;
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe('frame-quality gate (POST-19)', () => {
  it('accepts a well-lit, centered, clearly visible seated front camera view', () => {
    const result = evaluateFrameQuality(makeSeatedFrame(), {
      mode: 'seated',
      lighting: GOOD_LIGHTING,
    });

    expect(validateQuality(result)).toBe(true);
    expect(result.status).toBe('USABLE');
    expect(result.suitableForAssessment).toBe(true);
    expect(result.personVisibility).toBe('DETECTED');
    expect(result.checks.personVisibility.status).toBe('PASS');
    expect(result.checks.frameCoverage.status).toBe('PASS');
    expect(result.checks.lighting.status).toBe('PASS');
    expect(result.checks.cameraPosition.status).toBe('PASS');
    expect(result.reasons).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.disclaimer).toBe(NON_MEDICAL_QUALITY_DISCLAIMER);
  });

  describe('person visibility checks', () => {
    it('flags NO_PERSON_DETECTED as UNUSABLE when no pose is detected', () => {
      const frame = makeSeatedFrame({ status: 'no_pose', landmarks: [], worldLandmarks: [] });
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(validateQuality(result)).toBe(true);
      expect(result.status).toBe('UNUSABLE');
      expect(result.suitableForAssessment).toBe(false);
      expect(result.personVisibility).toBe('NOT_DETECTED');
      expect(result.checks.personVisibility.status).toBe('FAIL');
      expect(result.reasons).toContain('NO_PERSON_DETECTED');
      expect(result.warnings[0].recoveryHint).toMatch(/Step into the camera view/i);
    });

    it('flags REQUIRED_LANDMARKS_OCCLUDED when a shoulder or face is hidden', () => {
      const frame = makeSeatedFrame();
      frame.landmarks[11].visibility = 0.2;
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('UNUSABLE');
      expect(result.suitableForAssessment).toBe(false);
      expect(result.checks.personVisibility.status).toBe('FAIL');
      expect(result.reasons).toContain('REQUIRED_LANDMARKS_OCCLUDED');
    });

    it('flags LOW_LANDMARK_CONFIDENCE as DEGRADED when visibility is marginal', () => {
      const frame = makeSeatedFrame();
      frame.landmarks[0].visibility = 0.65;
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('DEGRADED');
      expect(result.suitableForAssessment).toBe(true);
      expect(result.checks.personVisibility.status).toBe('WARN');
      expect(result.reasons).toContain('LOW_LANDMARK_CONFIDENCE');
    });
  });

  describe('frame coverage checks', () => {
    it('flags LOW_RESOLUTION as UNUSABLE below 320x320', () => {
      const frame = makeSeatedFrame({ imageSize: { width: 240, height: 180 } });
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('UNUSABLE');
      expect(result.suitableForAssessment).toBe(false);
      expect(result.checks.frameCoverage.status).toBe('FAIL');
      expect(result.reasons).toContain('LOW_RESOLUTION');
    });

    it('flags SUBJECT_CLIPPED as UNUSABLE when required landmarks leave the frame', () => {
      const frame = makeSeatedFrame();
      frame.landmarks[12].x = 1.05;
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('UNUSABLE');
      expect(result.suitableForAssessment).toBe(false);
      expect(result.reasons).toContain('SUBJECT_CLIPPED');
    });

    it('flags NEAR_FRAME_EDGE as DEGRADED when landmarks sit on the border', () => {
      const frame = makeSeatedFrame();
      frame.landmarks[11].x = 0.02;
      frame.landmarks[12].x = 0.62;
      const result = evaluateFrameQuality(frame, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('DEGRADED');
      expect(result.suitableForAssessment).toBe(true);
      expect(result.reasons).toContain('NEAR_FRAME_EDGE');
    });

    it('flags SUBJECT_TOO_FAR as DEGRADED or UNUSABLE based on shoulder span', () => {
      const farWarn = makeSeatedFrame();
      farWarn.landmarks[11] = { x: 0.43, y: 0.4, z: 0, visibility: 0.95 };
      farWarn.landmarks[12] = { x: 0.57, y: 0.4, z: 0, visibility: 0.95 };
      farWarn.landmarks[0] = { x: 0.5, y: 0.3, z: 0, visibility: 0.95 };
      const warnResult = evaluateFrameQuality(farWarn, { lighting: GOOD_LIGHTING });
      expect(warnResult.status).toBe('DEGRADED');
      expect(warnResult.reasons).toContain('SUBJECT_TOO_FAR');

      const farFail = makeSeatedFrame();
      farFail.landmarks[11] = { x: 0.46, y: 0.4, z: 0, visibility: 0.95 };
      farFail.landmarks[12] = { x: 0.54, y: 0.4, z: 0, visibility: 0.95 };
      farFail.landmarks[0] = { x: 0.5, y: 0.35, z: 0, visibility: 0.95 };
      const failResult = evaluateFrameQuality(farFail, { lighting: GOOD_LIGHTING });
      expect(failResult.status).toBe('UNUSABLE');
      expect(failResult.suitableForAssessment).toBe(false);
      expect(failResult.reasons).toContain('SUBJECT_TOO_FAR');
    });

    it('flags SUBJECT_TOO_CLOSE when shoulders fill too much of the frame', () => {
      const closeFail = makeSeatedFrame();
      closeFail.landmarks[11] = { x: 0.06, y: 0.5, z: 0, visibility: 0.95 };
      closeFail.landmarks[12] = { x: 0.94, y: 0.5, z: 0, visibility: 0.95 };
      const result = evaluateFrameQuality(closeFail, { lighting: GOOD_LIGHTING });

      expect(result.status).toBe('UNUSABLE');
      expect(result.reasons).toContain('SUBJECT_TOO_CLOSE');
    });

    it('flags FULL_BODY_NOT_IN_FRAME in full_body mode when ankles are missing', () => {
      const frame = makeSeatedFrame();
      frame.landmarks[27].visibility = 0.1;
      frame.landmarks[28].visibility = 0.1;
      const result = evaluateFrameQuality(frame, {
        mode: 'full_body',
        lighting: GOOD_LIGHTING,
      });

      expect(result.status).toBe('DEGRADED');
      expect(result.reasons).toContain('FULL_BODY_NOT_IN_FRAME');
    });
  });

  describe('lighting checks and pixel sampler', () => {
    it('computes accurate brightness and contrast from RGBA pixel buffers', () => {
      const dark = computeLightingMetricsFromRgba(makeSolidRgba(10, 10, 10));
      expect(dark).toEqual({ meanBrightness: 10, contrastStdDev: 0 });

      const balanced = computeLightingMetricsFromRgba(makeCheckeredRgba(80, 180));
      expect(balanced?.meanBrightness).toBeCloseTo(130, 5);
      expect(balanced?.contrastStdDev).toBeCloseTo(50, 5);

      expect(computeLightingMetricsFromRgba(new Uint8ClampedArray())).toBeNull();
    });

    it.each([
      [{ meanBrightness: 12, contrastStdDev: 35 }, 'UNUSABLE', 'TOO_DARK'],
      [{ meanBrightness: 28, contrastStdDev: 35 }, 'DEGRADED', 'LOW_LIGHT'],
      [{ meanBrightness: 250, contrastStdDev: 35 }, 'UNUSABLE', 'OVEREXPOSED'],
      [{ meanBrightness: 230, contrastStdDev: 35 }, 'DEGRADED', 'BRIGHT_FRAME'],
      [{ meanBrightness: 120, contrastStdDev: 5 }, 'UNUSABLE', 'LOW_CONTRAST'],
      [{ meanBrightness: 120, contrastStdDev: 18 }, 'DEGRADED', 'LIMITED_CONTRAST'],
    ] as const)(
      'classifies lighting %o as %s with %s',
      (lighting, expectedStatus, expectedCode) => {
        const result = evaluateFrameQuality(makeSeatedFrame(), { lighting });
        expect(validateQuality(result)).toBe(true);
        expect(result.status).toBe(expectedStatus);
        expect(result.reasons).toContain(expectedCode);
      },
    );

    it('marks lighting as NOT_EVALUATED when no lighting metrics are provided', () => {
      const result = evaluateFrameQuality(makeSeatedFrame(), { lighting: null });
      expect(result.status).toBe('USABLE');
      expect(result.checks.lighting.status).toBe('NOT_EVALUATED');
      expect(result.metrics.meanBrightness).toBeNull();
      expect(result.metrics.contrastStdDev).toBeNull();
    });
  });

  describe('camera position checks', () => {
    it('flags SUBJECT_OFF_CENTER as DEGRADED or UNUSABLE when shifted sideways', () => {
      const warnFrame = makeSeatedFrame();
      warnFrame.landmarks[0].x = 0.76;
      warnFrame.landmarks[11].x = 0.6;
      warnFrame.landmarks[12].x = 0.92;
      const warnResult = evaluateFrameQuality(warnFrame, { lighting: GOOD_LIGHTING });
      expect(warnResult.status).toBe('DEGRADED');
      expect(warnResult.reasons).toContain('SUBJECT_OFF_CENTER');

      const failFrame = makeSeatedFrame();
      failFrame.landmarks[0].x = 0.86;
      failFrame.landmarks[11].x = 0.76;
      failFrame.landmarks[12].x = 0.96;
      const failResult = evaluateFrameQuality(failFrame, { lighting: GOOD_LIGHTING });
      expect(failResult.status).toBe('UNUSABLE');
      expect(failResult.reasons).toContain('SUBJECT_OFF_CENTER');
    });

    it('flags CAMERA_TOO_LOW when head is near top and CAMERA_TOO_HIGH when subject sits too low', () => {
      const lowCamera = makeSeatedFrame();
      lowCamera.landmarks[0].y = 0.05;
      expect(evaluateFrameQuality(lowCamera, { lighting: GOOD_LIGHTING }).reasons).toContain(
        'CAMERA_TOO_LOW',
      );

      const highCamera = makeSeatedFrame();
      highCamera.landmarks[0].y = 0.72;
      highCamera.landmarks[11].y = 0.88;
      highCamera.landmarks[12].y = 0.88;
      expect(evaluateFrameQuality(highCamera, { lighting: GOOD_LIGHTING }).reasons).toContain(
        'CAMERA_TOO_HIGH',
      );
    });

    it('flags CAMERA_TILTED when shoulder roll exceeds threshold', () => {
      const tilted = makeSeatedFrame();
      tilted.landmarks[11] = { x: 0.4, y: 0.3, z: 0, visibility: 0.95 };
      tilted.landmarks[12] = { x: 0.6, y: 0.65, z: 0, visibility: 0.95 };
      tilted.landmarks[0] = { x: 0.5, y: 0.25, z: 0, visibility: 0.95 };
      const result = evaluateFrameQuality(tilted, { lighting: GOOD_LIGHTING });
      expect(result.reasons).toContain('CAMERA_TILTED');
    });

    it('flags CAMERA_ANGLE_OBLIQUE when a front-view subject is turned sharply sideways', () => {
      const oblique = makeSeatedFrame({ imageSize: { width: 640, height: 480 } });
      oblique.landmarks[0] = { x: 0.5, y: 0.2, z: 0, visibility: 0.95 };
      oblique.landmarks[11] = { x: 0.47, y: 0.6, z: 0, visibility: 0.95 };
      oblique.landmarks[12] = { x: 0.53, y: 0.6, z: 0, visibility: 0.95 };
      const result = evaluateFrameQuality(oblique, { lighting: GOOD_LIGHTING });
      expect(result.status).toBe('UNUSABLE');
      expect(result.reasons).toContain('CAMERA_ANGLE_OBLIQUE');
    });

    it('flags CAMERA_ANGLE_INVERTED and UNSUPPORTED_CAMERA_VIEW as UNUSABLE', () => {
      const inverted = makeSeatedFrame();
      inverted.landmarks[0].y = 0.65;
      inverted.landmarks[11].y = 0.4;
      inverted.landmarks[12].y = 0.4;
      expect(evaluateFrameQuality(inverted, { lighting: GOOD_LIGHTING }).reasons).toContain(
        'CAMERA_ANGLE_INVERTED',
      );

      const side = makeSeatedFrame({ view: 'side' });
      const sideResult = evaluateFrameQuality(side, { mode: 'seated', lighting: GOOD_LIGHTING });
      expect(sideResult.status).toBe('UNUSABLE');
      expect(sideResult.reasons).toContain('UNSUPPORTED_CAMERA_VIEW');
    });
  });

  describe('recovery hints, thresholds alignment, and non-medical wording', () => {
    it('provides actionable non-medical hints for every catalogued quality reason', () => {
      const medicalPattern =
        /\b(diagnos(e|is|tic)|disease|disorder|scoliosis|kyphosis|clinical|medical treatment|prescrib)\b/i;

      for (const [code, entry] of Object.entries(QUALITY_REASON_CATALOG)) {
        const described = describeQualityReason(code);
        expect(described.message.length).toBeGreaterThan(10);
        expect(described.recoveryHint.length).toBeGreaterThan(10);
        expect(described.message).not.toMatch(medicalPattern);
        expect(described.recoveryHint).not.toMatch(medicalPattern);
        expect(described.category).toBe(entry.category);
      }

      expect(NON_MEDICAL_QUALITY_DISCLAIMER).toMatch(/not provide a medical diagnosis/i);
    });

    it('matches the agreed API media quality baseline thresholds', () => {
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minWidth).toBe(320);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minHeight).toBe(320);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minBrightnessUnusable).toBe(20);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minBrightnessWarn).toBe(35);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.maxBrightnessWarn).toBe(220);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.maxBrightnessUnusable).toBe(245);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minContrastUnusable).toBe(10);
      expect(DEFAULT_FRAME_QUALITY_THRESHOLDS.minContrastWarn).toBe(25);
    });
  });
});
