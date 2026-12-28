import type {
  MediaJob,
  MediaJobManifest,
  MediaJobResult,
} from '../../../../../contracts/media-jobs';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function id(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 128;
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function utc(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 19) === value.slice(0, 19)
  );
}
function size(value: unknown): value is { width: number; height: number } {
  return (
    record(value) &&
    Number.isInteger(value.width) &&
    Number.isInteger(value.height) &&
    (value.width as number) > 0 &&
    (value.height as number) > 0
  );
}

export function readMediaJob(
  value: unknown,
  manifest: MediaJobManifest,
  previous?: MediaJob,
): MediaJob {
  const total = manifest.inputType === 'image' ? 1 : manifest.frames.length;
  if (
    !record(value) ||
    value.schemaVersion !== '0.1.0-draft' ||
    !id(value.jobId) ||
    value.clientRequestId !== manifest.clientRequestId ||
    value.view !== manifest.view ||
    value.inputType !== manifest.inputType ||
    !utc(value.createdAt) ||
    !utc(value.updatedAt) ||
    Date.parse(value.updatedAt) < Date.parse(value.createdAt) ||
    value.totalFrames !== total ||
    !Number.isInteger(value.processedFrames) ||
    (value.processedFrames as number) < 0 ||
    (value.processedFrames as number) > total ||
    !['queued', 'processing', 'completed', 'failed', 'cancelled'].includes(String(value.status))
  ) {
    throw new Error('The processing service returned an invalid or mismatched job.');
  }
  if (
    previous &&
    (value.jobId !== previous.jobId ||
      value.createdAt !== previous.createdAt ||
      Date.parse(value.updatedAt) < Date.parse(previous.updatedAt) ||
      (value.processedFrames as number) < previous.processedFrames ||
      (['completed', 'failed', 'cancelled'].includes(previous.status) &&
        value.status !== previous.status) ||
      (previous.status === 'completed' && value.assessmentId !== previous.assessmentId) ||
      (previous.status === 'processing' && value.status === 'queued'))
  ) {
    throw new Error('The processing service returned an inconsistent job update.');
  }
  if (
    (value.status === 'queued' && value.processedFrames !== 0) ||
    (value.status === 'completed' &&
      (!id(value.assessmentId) || value.processedFrames !== total || value.error !== null)) ||
    (value.status !== 'completed' && value.assessmentId !== null) ||
    (value.status === 'failed' &&
      (!record(value.error) ||
        !id(value.error.code) ||
        typeof value.error.message !== 'string' ||
        !value.error.message)) ||
    (value.status !== 'failed' && value.error !== null)
  ) {
    throw new Error('The processing service returned an inconsistent job state.');
  }
  return value as unknown as MediaJob;
}

export function readMediaJobResult(
  value: unknown,
  manifest: MediaJobManifest,
  job: MediaJob,
): MediaJobResult {
  const expected =
    manifest.inputType === 'image'
      ? [{ index: 0, timestampMs: 0, imageSize: manifest.sourceSize }]
      : manifest.frames;
  if (
    !record(value) ||
    value.schemaVersion !== '0.1.0-draft' ||
    value.jobId !== job.jobId ||
    value.assessmentId !== job.assessmentId ||
    value.inputType !== manifest.inputType ||
    value.view !== manifest.view ||
    !utc(value.createdAt) ||
    typeof value.pipelineVersion !== 'string' ||
    !value.pipelineVersion ||
    !Array.isArray(value.frames) ||
    value.frames.length !== expected.length
  ) {
    throw new Error('The processing service returned an invalid or mismatched result.');
  }
  for (const [index, frame] of value.frames.entries()) {
    const source = expected[index];
    if (
      !record(frame) ||
      frame.index !== source.index ||
      frame.timestampMs !== source.timestampMs ||
      !size(frame.imageSize) ||
      frame.imageSize.width !== source.imageSize.width ||
      frame.imageSize.height !== source.imageSize.height ||
      !['USABLE', 'DEGRADED', 'UNUSABLE'].includes(String(frame.quality)) ||
      !Array.isArray(frame.reasons) ||
      !frame.reasons.every((r) => typeof r === 'string' && !!r) ||
      !Array.isArray(frame.measurements)
    )
      throw new Error('The processing service returned invalid frame results.');
    const keys = new Set<string>();
    for (const measurement of frame.measurements) {
      if (
        !record(measurement) ||
        typeof measurement.key !== 'string' ||
        !measurement.key ||
        keys.has(measurement.key) ||
        typeof measurement.unit !== 'string' ||
        !measurement.unit ||
        !(measurement.available === true
          ? finite(measurement.value)
          : measurement.available === false && measurement.value === null)
      ) {
        throw new Error('The processing service returned invalid measurements.');
      }
      keys.add(measurement.key);
    }
  }
  return value as unknown as MediaJobResult;
}

export function serviceError(status: number, value: unknown): Error {
  if (status === 404 || status === 405)
    return new Error(
      'Assessment jobs are not available on the connected API. Use the image quality check or connect the processing service.',
    );
  const detail = record(value) && record(value.detail) ? value.detail : value;
  return new Error(
    record(detail) && typeof detail.message === 'string'
      ? detail.message
      : status === 413
        ? 'The processing service rejected the file size. Choose a smaller image.'
        : status === 415
          ? 'The processing service does not support this media format.'
          : `The processing request failed (HTTP ${status}).`,
  );
}
