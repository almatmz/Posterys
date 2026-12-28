import { describe, expect, it, vi } from 'vitest';
import { MediaJobRequest } from '../features/media/media-job-request';
import { readMediaJob, readMediaJobResult } from '../features/media/media-job-validation';
import type { UploadReply } from '../features/media/job-upload';
import type { MediaJob, MediaJobManifest, MediaJobResult } from '../../../../contracts/media-jobs';
import examples from '../../../../fixtures/media-jobs.json';
import type { SampledVideo } from '../features/media/video-sampling';

const input: MediaJobManifest = {
  schemaVersion: '0.1.0-draft',
  clientRequestId: 'request-1',
  consentToProcess: true,
  view: 'front',
  inputType: 'image',
  mimeType: 'image/jpeg',
  sourceSize: { width: 640, height: 480 },
};
function snapshot(status: MediaJob['status'] = 'queued', key = 'request-1'): MediaJob {
  const base = {
    schemaVersion: '0.1.0-draft' as const,
    jobId: `job-${key}`,
    clientRequestId: key,
    inputType: 'image' as const,
    view: 'front' as const,
    createdAt: '2026-12-28T09:00:00Z',
    updatedAt: '2026-12-28T09:00:01Z',
    totalFrames: 1,
    processedFrames: status === 'completed' ? 1 : 0,
  };
  if (status === 'completed') return { ...base, status, assessmentId: 'assessment-1', error: null };
  if (status === 'failed')
    return {
      ...base,
      status,
      assessmentId: null,
      error: { code: 'PROCESSING_FAILED', message: 'Unable to process this image.' },
    };
  return { ...base, status, assessmentId: null, error: null };
}
const result: MediaJobResult = {
  schemaVersion: '0.1.0-draft',
  jobId: 'job-request-1',
  assessmentId: 'assessment-1',
  inputType: 'image',
  view: 'front',
  createdAt: '2026-12-28T09:00:02Z',
  pipelineVersion: 'test-only',
  frames: [
    {
      index: 0,
      timestampMs: 0,
      imageSize: input.sourceSize,
      quality: 'USABLE',
      reasons: [],
      measurements: [{ key: 'exampleAngle', unit: 'deg', available: false, value: null }],
    },
  ],
};
const file = () => new File(['image-bytes'], 'input.jpg', { type: 'image/jpeg' });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
const defaults = { decode: async () => input.sourceSize, uuid: () => 'request-1', pollMs: 1 };

describe('media job lifecycle against controlled transport replies', () => {
  it('sends explicit manifest and bytes, observes byte events and serial states, then validates a result', async () => {
    const phases: string[] = [];
    const statuses = [snapshot('processing'), snapshot('completed')];
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      json(String(url).endsWith('/result') ? result : statuses.shift()),
    );
    const request = new MediaJobRequest({
      ...defaults,
      fetcher,
      uploader: async (_url, form, _signal, progress) => {
        expect(JSON.parse(String(form.get('manifest')))).toEqual(input);
        expect(await (form.get('file') as File).text()).toBe('image-bytes');
        progress(50, 100);
        expect(request.getSnapshot().uploadedBytes).toBe(50);
        expect(request.getSnapshot().totalBytes).toBe(100);
        return { status: 202, body: snapshot() };
      },
    });
    request.subscribe(() => phases.push(request.getSnapshot().phase));
    await request.submit(file(), 'front');
    expect(phases).toEqual(
      expect.arrayContaining(['preparing', 'uploading', 'queued', 'processing', 'completed']),
    );
    expect(request.getSnapshot().result).toEqual(result);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('retries uncertain creation with the same key, but starts a new key after a known server failure', async () => {
    const keys: string[] = [];
    let nextKey = 0;
    const request = new MediaJobRequest({
      ...defaults,
      uuid: () => `request-${++nextKey}`,
      uploader: async (_url, form) => {
        const key = JSON.parse(String(form.get('manifest'))).clientRequestId;
        keys.push(key);
        if (keys.length === 1) throw new Error('Connection lost after sending.');
        return { status: 202, body: snapshot('failed', key) };
      },
    });
    await request.submit(file(), 'front');
    await request.retry();
    expect(request.getSnapshot().error).toBe('Unable to process this image.');
    await request.retry();
    expect(keys).toEqual(['request-1', 'request-1', 'request-2']);
  });

  it('resumes a known completed job after a result timeout without another upload', async () => {
    let responses = 0;
    const uploader = vi.fn(async () => ({ status: 202, body: snapshot('completed') }));
    const fetcher = vi.fn<typeof fetch>(async () => {
      if (++responses === 1) return await new Promise<Response>(() => {});
      return json(result);
    });
    const request = new MediaJobRequest({ ...defaults, requestTimeoutMs: 10, uploader, fetcher });
    await request.submit(file(), 'front');
    expect(request.getSnapshot().error).toContain('timed out');
    await request.retry();
    expect(request.getSnapshot().result).toEqual(result);
    expect(uploader).toHaveBeenCalledTimes(1);
  });

  it('cancels a known queued job and stops polling', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => json(snapshot('cancelled')));
    const request = new MediaJobRequest({
      ...defaults,
      pollMs: 1000,
      fetcher,
      uploader: async () => ({ status: 202, body: snapshot() }),
    });
    const pending = request.submit(file(), 'front');
    await vi.waitFor(() => expect(request.getSnapshot().phase).toBe('queued'));
    request.cancel(false);
    await pending;
    await vi.waitFor(() =>
      expect(request.getSnapshot().cancellation).toBe('Server cancellation confirmed.'),
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toMatch(/job-request-1\/cancel$/);
    expect(fetcher.mock.calls[0][1]?.method).toBe('POST');
  });

  it('does not claim cancellation when the cancel response is lost', async () => {
    const request = new MediaJobRequest({
      ...defaults,
      pollMs: 1000,
      uploader: async () => ({ status: 202, body: snapshot() }),
      fetcher: async () => {
        throw new TypeError('Network error');
      },
    });
    const pending = request.submit(file(), 'front');
    await vi.waitFor(() => expect(request.getSnapshot().phase).toBe('queued'));
    request.cancel(false);
    await pending;
    await vi.waitFor(() =>
      expect(request.getSnapshot().cancellation).toContain('Could not confirm'),
    );
  });

  it('also cancels a known unfinished server job when discarding a local polling failure', async () => {
    let cancellations = 0;
    const request = new MediaJobRequest({
      ...defaults,
      uploader: async () => ({ status: 202, body: snapshot() }),
      fetcher: async (url) => {
        if (!String(url).endsWith('/cancel')) throw new TypeError('Connection lost');
        cancellations++;
        return json(snapshot('cancelled'));
      },
    });
    await request.submit(file(), 'front');
    expect(request.getSnapshot().phase).toBe('failed');
    request.cancel();
    await vi.waitFor(() => expect(cancellations).toBe(1));
    expect(request.getSnapshot().phase).toBe('idle');
  });

  it('cleans up a late accepted upload without changing the new selection', async () => {
    const late = deferred<UploadReply>();
    const fetcher = vi.fn<typeof fetch>(async () => json(snapshot('cancelled')));
    const request = new MediaJobRequest({ ...defaults, fetcher, uploader: () => late.promise });
    const pending = request.submit(file(), 'front');
    await vi.waitFor(() => expect(request.getSnapshot().phase).toBe('uploading'));
    request.cancel();
    await pending;
    late.resolve({ status: 202, body: snapshot() });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(request.getSnapshot().phase).toBe('idle');
    expect(request.getSnapshot().result).toBeNull();
  });

  it('discards a late parsed result even if the transport ignores abort', async () => {
    const body = deferred<MediaJobResult>();
    const fetcher = vi.fn<typeof fetch>(
      async () => ({ ok: true, json: () => body.promise }) as Response,
    );
    const request = new MediaJobRequest({
      ...defaults,
      fetcher,
      uploader: async () => ({ status: 202, body: snapshot('completed') }),
    });
    const pending = request.submit(file(), 'front');
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    request.cancel();
    await pending;
    body.resolve(result);
    await Promise.resolve();
    expect(request.getSnapshot().result).toBeNull();
    expect(request.getSnapshot().phase).toBe('idle');
  });

  it('cannot replace a newer completed result or cancel its job when an old creation reply arrives', async () => {
    const old = deferred<UploadReply>();
    let sequence = 0;
    let uploads = 0;
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      json(
        String(url).endsWith('/cancel')
          ? snapshot('cancelled')
          : { ...result, jobId: 'job-request-2' },
      ),
    );
    const request = new MediaJobRequest({
      ...defaults,
      fetcher,
      uuid: () => `request-${++sequence}`,
      uploader: () =>
        ++uploads === 1
          ? old.promise
          : Promise.resolve({ status: 202, body: snapshot('completed', 'request-2') }),
    });
    const first = request.submit(file(), 'front');
    await vi.waitFor(() => expect(request.getSnapshot().phase).toBe('uploading'));
    await request.submit(file(), 'front');
    await first;
    expect(request.getSnapshot().result?.jobId).toBe('job-request-2');
    old.resolve({ status: 202, body: snapshot() });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(String(fetcher.mock.calls[1][0])).toMatch(/job-request-1\/cancel$/);
    expect(request.getSnapshot().result?.jobId).toBe('job-request-2');
    expect(request.getSnapshot().phase).toBe('completed');
  });

  it('bounds total processing time and resumes polling the same job on retry', async () => {
    let completed = false;
    const uploader = vi.fn(async () => ({ status: 202, body: snapshot() }));
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      json(
        String(url).endsWith('/result') ? result : snapshot(completed ? 'completed' : 'processing'),
      ),
    );
    const request = new MediaJobRequest({
      ...defaults,
      processingTimeoutMs: 20,
      uploader,
      fetcher,
    });
    await request.submit(file(), 'front');
    expect(request.getSnapshot().error).toContain('Processing exceeded');
    completed = true;
    await request.retry();
    expect(request.getSnapshot().phase).toBe('completed');
    expect(uploader).toHaveBeenCalledTimes(1);
  });

  it.each([404, 405, 413, 415, 500])(
    'reports HTTP %i without falling back to the image endpoint',
    async (status) => {
      const fetcher = vi.fn<typeof fetch>();
      const request = new MediaJobRequest({
        ...defaults,
        fetcher,
        uploader: async () => ({ status, body: null }),
      });
      await request.submit(file(), 'front');
      expect(request.getSnapshot().phase).toBe('failed');
      expect(request.getSnapshot().error).not.toBe('');
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it('does not overlap status requests or poll after failure', async () => {
    const first = deferred<Response>();
    const fetcher = vi.fn<typeof fetch>(() => first.promise);
    const request = new MediaJobRequest({
      ...defaults,
      fetcher,
      uploader: async () => ({ status: 202, body: snapshot() }),
    });
    const pending = request.submit(file(), 'front');
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(fetcher).toHaveBeenCalledTimes(1);
    first.resolve(json(snapshot('failed')));
    await pending;
    expect(request.getSnapshot().phase).toBe('failed');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('video job handoff and retries', () => {
  const manifest = examples.videoManifest as Extract<MediaJobManifest, { inputType: 'video' }>;
  const sampled: SampledVideo = {
    durationMs: manifest.durationMs,
    sourceSize: manifest.sourceSize,
    frames: manifest.frames.map((descriptor) => ({
      descriptor,
      blob: new Blob(['test JPEG bytes'], { type: 'image/jpeg' }),
    })),
  };
  const video = () => new File(['original-video-and-audio'], 'input.mp4', { type: 'video/mp4' });

  it('reuses identical prepared bytes after uncertain creation, uploads no original and displays the matching video result', async () => {
    const sample = vi.fn(async (_file, _signal, progress) => {
      progress(2, 2);
      return sampled;
    });
    let uploads = 0;
    const request = new MediaJobRequest({
      sample,
      uuid: () => manifest.clientRequestId,
      fetcher: async () => json(examples.result),
      uploader: async (_url, form) => {
        expect(form.get('file')).toBeNull();
        expect(JSON.parse(String(form.get('manifest')))).toEqual(manifest);
        const frames = form.getAll('frames') as File[];
        expect(frames.map((frame) => frame.name)).toEqual(['frame-000.jpg', 'frame-001.jpg']);
        expect(await frames[0].text()).toBe('test JPEG bytes');
        if (++uploads === 1) throw new Error('Unknown acceptance');
        return { status: 202, body: examples.jobs[2] };
      },
    });
    await request.submit(video(), 'front');
    expect(request.getSnapshot().sampledFrames).toBe(2);
    expect(request.getSnapshot().error).toBe('Unknown acceptance');
    await request.retry();
    expect(sample).toHaveBeenCalledTimes(1);
    expect(uploads).toBe(2);
    expect(request.getSnapshot().result).toEqual(examples.result);
  });

  it('stops before upload when decoding fails', async () => {
    const uploader = vi.fn();
    const request = new MediaJobRequest({
      uploader,
      sample: async () => {
        throw new Error('Unsupported video codec');
      },
    });
    await request.submit(video(), 'front');
    expect(request.getSnapshot().error).toBe('Unsupported video codec');
    expect(uploader).not.toHaveBeenCalled();
  });

  it('discards late sampling output/progress when preparation was cancelled', async () => {
    const late = deferred<SampledVideo>();
    const uploader = vi.fn();
    let progress!: (done: number, total: number) => void;
    const request = new MediaJobRequest({
      uploader,
      sample: (_file, _signal, report) => {
        progress = report;
        return late.promise;
      },
    });
    const pending = request.submit(video(), 'front');
    request.cancel(false);
    await pending;
    late.resolve(sampled);
    progress(2, 2);
    await Promise.resolve();
    expect(request.getSnapshot().phase).toBe('cancelled');
    expect(request.getSnapshot().sampledFrames).toBe(0);
    expect(request.getSnapshot().cancellation).toContain('Nothing was uploaded');
    expect(uploader).not.toHaveBeenCalled();
  });

  it('prepares a fresh payload under a new key after a known server failure', async () => {
    let sequence = 0;
    const sample = vi.fn(async () => sampled);
    const keys: string[] = [];
    const request = new MediaJobRequest({
      sample,
      uuid: () => `video-${++sequence}`,
      uploader: async (_url, form) => {
        const key = JSON.parse(String(form.get('manifest'))).clientRequestId;
        keys.push(key);
        return { status: 202, body: { ...examples.jobs[3], clientRequestId: key } };
      },
    });
    await request.submit(video(), 'front');
    await request.retry();
    expect(keys).toEqual(['video-1', 'video-2']);
    expect(sample).toHaveBeenCalledTimes(2);
  });
});

describe('untrusted job/result responses', () => {
  it.each([
    { clientRequestId: 'other' },
    { view: 'side' },
    { totalFrames: 2 },
    { processedFrames: -1 },
    { createdAt: '2026-02-30T09:00:00Z' },
    { processedFrames: 1 },
    { status: 'completed', assessmentId: null },
  ])('rejects mismatched or inconsistent snapshots %j', (patch) => {
    expect(() => readMediaJob({ ...snapshot(), ...patch }, input)).toThrow();
  });
  it('rejects terminal transitions and decreasing progress/time', () => {
    expect(() => readMediaJob(snapshot(), input, snapshot('processing'))).toThrow('inconsistent');
    expect(() => readMediaJob(snapshot('failed'), input, snapshot('completed'))).toThrow(
      'inconsistent',
    );
    expect(() =>
      readMediaJob(
        { ...snapshot('processing'), updatedAt: '2026-12-28T09:00:00Z' },
        input,
        snapshot('processing'),
      ),
    ).toThrow('inconsistent');
  });
  it('matches the result identity, dimensions, timestamps, counts and missing-value semantics', () => {
    for (const patch of [{ jobId: 'wrong' }, { assessmentId: 'wrong' }, { frames: [] }])
      expect(() =>
        readMediaJobResult({ ...result, ...patch }, input, snapshot('completed')),
      ).toThrow();
    for (const patch of [
      { timestampMs: 1 },
      { imageSize: { width: 1, height: 1 } },
      { measurements: [{ key: 'angle', unit: 'deg', available: false, value: 0 }] },
      { measurements: [{ key: 'angle', unit: 'deg', available: true, value: Infinity }] },
    ])
      expect(() =>
        readMediaJobResult(
          { ...result, frames: [{ ...result.frames[0], ...patch }] },
          input,
          snapshot('completed'),
        ),
      ).toThrow();
    expect(readMediaJobResult(result, input, snapshot('completed'))).toEqual(result);
  });
});
