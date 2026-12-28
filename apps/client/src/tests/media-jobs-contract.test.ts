import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import schema from '../../../../contracts/media-jobs.schema.json';
import examples from '../../../../fixtures/media-jobs.json';
import type {
  MediaJob,
  MediaJobManifest,
  MediaMeasurement,
} from '../../../../contracts/media-jobs';

const ajv = new Ajv({ allErrors: true, strict: false, strictNumbers: true });
ajv.addSchema(schema);
const manifest = ajv.compile({ $ref: `${schema.$id}#/definitions/manifest` });
const job = ajv.compile({ $ref: `${schema.$id}#/definitions/job` });
const result = ajv.compile({ $ref: `${schema.$id}#/definitions/result` });

describe('proposed media-job handoff', () => {
  it('accepts both request types and every alternative job state', () => {
    expect(manifest(examples.imageManifest)).toBe(true);
    expect(manifest(examples.videoManifest)).toBe(true);
    expect(examples.jobs.every((value) => job(value))).toBe(true);
    expect(result(examples.result)).toBe(true);
  });

  it('keeps representative TypeScript producers compatible with the wire schema', () => {
    const input = {
      schemaVersion: '0.1.0-draft',
      clientRequestId: 'typed-request',
      consentToProcess: true,
      inputType: 'image',
      mimeType: 'image/jpeg',
      view: 'front',
      sourceSize: { width: 1280, height: 720 },
    } satisfies MediaJobManifest;
    const output = {
      schemaVersion: '0.1.0-draft',
      jobId: 'typed-job',
      clientRequestId: input.clientRequestId,
      inputType: 'image',
      view: 'front',
      createdAt: '2026-12-28T09:00:00Z',
      updatedAt: '2026-12-28T09:00:01Z',
      totalFrames: 1,
      processedFrames: 1,
      status: 'completed',
      assessmentId: 'typed-result',
      error: null,
    } satisfies MediaJob;
    const unavailable = {
      key: 'exampleAngle',
      unit: 'deg',
      available: false,
      value: null,
    } satisfies MediaMeasurement;
    expect(manifest(input)).toBe(true);
    expect(job(output)).toBe(true);
    expect(unavailable.value).toBeNull();
  });

  it.each([false, null, 'true'])('rejects invalid processing consent %s', (consentToProcess) => {
    expect(manifest({ ...examples.imageManifest, consentToProcess })).toBe(false);
  });

  it('rejects absent consent and video metadata attached to an image request', () => {
    const { consentToProcess: _consent, ...missing } = examples.imageManifest;
    expect(manifest(missing)).toBe(false);
    expect(manifest({ ...examples.imageManifest, frames: [] })).toBe(false);
    expect(manifest({ ...examples.imageManifest, mimeType: 'video/mp4' })).toBe(false);
  });

  it.each([0, -1, Infinity, 60001])('rejects an invalid video duration %s', (durationMs) => {
    expect(manifest({ ...examples.videoManifest, durationMs })).toBe(false);
  });

  it('rejects absent/empty frames, excessive frame count and unsupported sampling versions', () => {
    const { frames: _frames, ...missing } = examples.videoManifest;
    expect(manifest(missing)).toBe(false);
    expect(manifest({ ...examples.videoManifest, frames: [] })).toBe(false);
    expect(manifest({ ...examples.videoManifest, frames: Array(31).fill(_frames[0]) })).toBe(false);
    expect(manifest({ ...examples.videoManifest, samplingVersion: 'unknown' })).toBe(false);
  });

  it('rejects unsafe frame names, invalid dimensions and negative media positions', () => {
    for (const patch of [
      { filename: '../frame-000.jpg' },
      { index: -1 },
      { timestampMs: -1 },
      { imageSize: { width: 0, height: 720 } },
    ]) {
      expect(
        manifest({
          ...examples.videoManifest,
          frames: [{ ...examples.videoManifest.frames[0], ...patch }],
        }),
      ).toBe(false);
    }
  });

  it('rejects success without a result identity and failure without an error', () => {
    expect(job({ ...examples.jobs[2], assessmentId: null })).toBe(false);
    expect(job({ ...examples.jobs[3], error: null })).toBe(false);
    expect(job({ ...examples.jobs[0], assessmentId: 'premature-result' })).toBe(false);
    expect(job({ ...examples.jobs[4], error: examples.jobs[3].error })).toBe(false);
  });

  it('rejects unsupported states and impossible basic count shapes', () => {
    expect(job({ ...examples.jobs[0], status: 'done' })).toBe(false);
    expect(job({ ...examples.jobs[0], processedFrames: 1 })).toBe(false);
    expect(job({ ...examples.jobs[0], totalFrames: 0 })).toBe(false);
    expect(job({ ...examples.jobs[0], processedFrames: -1 })).toBe(false);
    expect(job({ ...examples.jobs[0], inputType: 'image', totalFrames: 2 })).toBe(false);
  });

  it('keeps unavailable values null while accepting a genuine measured zero', () => {
    const [measured, missing] = examples.result.frames;
    expect(result({ ...examples.result, frames: [measured] })).toBe(true);
    expect(
      result({
        ...examples.result,
        frames: [
          { ...missing, measurements: [{ key: 'angle', unit: 'deg', available: false, value: 0 }] },
        ],
      }),
    ).toBe(false);
    expect(
      result({
        ...examples.result,
        frames: [
          {
            ...measured,
            measurements: [{ key: 'angle', unit: 'deg', available: true, value: null }],
          },
        ],
      }),
    ).toBe(false);
  });

  it('requires one image result at time/index zero and rejects extra fields', () => {
    expect(result({ ...examples.result, inputType: 'image' })).toBe(false);
    const imageFrame = { ...examples.result.frames[0], index: 0, timestampMs: 0 };
    expect(result({ ...examples.result, inputType: 'image', frames: [imageFrame] })).toBe(true);
    expect(result({ ...examples.result, inventedVerdict: 'healthy' })).toBe(false);
  });
});
