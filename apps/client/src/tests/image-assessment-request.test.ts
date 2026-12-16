import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ImageAssessmentRequest,
  IMAGE_REQUEST_TIMEOUT_MS,
} from '../features/media/image-assessment-request';
import fixture from '../../../../fixtures/media-assessment-result.json';

const file = new File(['sample'], 'first.jpg', { type: 'image/jpeg' });
const secondFile = new File(['another sample'], 'second.png', { type: 'image/png' });
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
afterEach(() => vi.useRealTimers());

describe('image upload request lifecycle', () => {
  it('submits only the selected image, view and explicit consent to the API', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(fixture));
    const request = new ImageAssessmentRequest(fetcher);
    await request.submit(file, 'front');
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:8000/api/v1/assessments/images');
    const form = options!.body as FormData;
    expect([...form.keys()].sort()).toEqual(['consent_to_process', 'file', 'view']);
    expect((form.get('file') as File).name).toBe('first.jpg');
    expect(form.get('view')).toBe('front');
    expect(form.get('consent_to_process')).toBe('true');
    expect(options!.signal).toBeInstanceOf(AbortSignal);
    expect(request.getSnapshot()).toEqual({ submitting: false, result: fixture, error: '' });
  });

  it.each(['success', 'failure'] as const)(
    'ignores a late %s after cancellation',
    async (outcome) => {
      const late = deferred<Response>();
      const fetcher = vi.fn<typeof fetch>().mockImplementation(() => late.promise);
      const request = new ImageAssessmentRequest(fetcher);
      const task = request.submit(file, 'front');
      request.cancel();
      expect(fetcher.mock.calls[0][1]!.signal!.aborted).toBe(true);
      if (outcome === 'success') late.resolve(Response.json(fixture));
      else late.reject(new Error('Late network failure'));
      await task;
      expect(request.getSnapshot()).toEqual({ submitting: false, result: null, error: '' });
    },
  );

  it('does not let an older response or its finally block affect a newer upload', async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);
    const request = new ImageAssessmentRequest(fetcher);
    const oldTask = request.submit(file, 'front');
    const newTask = request.submit(secondFile, 'side');
    expect(fetcher.mock.calls[0][1]!.signal!.aborted).toBe(true);
    first.resolve(Response.json(fixture));
    await oldTask;
    expect(request.getSnapshot()).toEqual({ submitting: true, result: null, error: '' });
    second.resolve(Response.json({ ...fixture, view: 'side' }));
    await newTask;
    expect(request.getSnapshot().result?.view).toBe('side');
  });

  it('checks cancellation again after asynchronous JSON parsing', async () => {
    const body = deferred<unknown>();
    const response = Response.json(fixture);
    response.json = vi.fn().mockImplementation(() => body.promise);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    const request = new ImageAssessmentRequest(fetcher);
    const task = request.submit(file, 'front');
    await vi.waitFor(() => expect(response.json).toHaveBeenCalled());
    request.cancel();
    body.resolve(fixture);
    await task;
    expect(request.getSnapshot().result).toBeNull();
  });

  it('times out even if fetch ignores abort, then permits a successful retry', async () => {
    vi.useFakeTimers();
    const late = deferred<Response>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => late.promise)
      .mockResolvedValueOnce(Response.json(fixture));
    const request = new ImageAssessmentRequest(fetcher);
    const task = request.submit(file, 'front');
    await vi.advanceTimersByTimeAsync(IMAGE_REQUEST_TIMEOUT_MS);
    expect(fetcher.mock.calls[0][1]!.signal!.aborted).toBe(true);
    expect(request.getSnapshot()).toMatchObject({
      submitting: false,
      result: null,
      error: expect.stringContaining('timed out'),
    });
    await request.submit(secondFile, 'front');
    late.resolve(
      Response.json({ ...fixture, quality: { ...fixture.quality, imageStatus: 'UNUSABLE' } }),
    );
    await task;
    expect(request.getSnapshot()).toEqual({ submitting: false, result: fixture, error: '' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the timeout when cancelled', async () => {
    vi.useFakeTimers();
    const late = deferred<Response>();
    const request = new ImageAssessmentRequest(
      vi.fn<typeof fetch>().mockImplementation(() => late.promise),
    );
    const task = request.submit(file, 'front');
    request.cancel();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(IMAGE_REQUEST_TIMEOUT_MS * 2);
    expect(request.getSnapshot().error).toBe('');
    late.resolve(Response.json(fixture));
    await task;
  });

  it.each([
    [
      Response.json({ message: 'The file is too large.' }, { status: 413 }),
      'The file is too large.',
    ],
    [new Response('<html>Unavailable</html>', { status: 503 }), 'HTTP 503'],
    [new Response('broken'), 'invalid JSON'],
    [Response.json({}), 'invalid image result'],
    [Response.json({ ...fixture, view: 'side' }), 'invalid image result'],
    [
      Response.json({ ...fixture, quality: { ...fixture.quality, reasons: null } }),
      'invalid image result',
    ],
  ])('shows a recoverable error for a failed or malformed response', async (response, message) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce(Response.json(fixture));
    const request = new ImageAssessmentRequest(fetcher);
    await request.submit(file, 'front');
    expect(request.getSnapshot()).toMatchObject({
      submitting: false,
      result: null,
      error: expect.stringContaining(message),
    });
    await request.submit(file, 'front');
    expect(request.getSnapshot().result).toEqual(fixture);
  });

  it('explains a network failure without exposing an unhandled rejection', async () => {
    const request = new ImageAssessmentRequest(
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    );
    await request.submit(file, 'front');
    expect(request.getSnapshot()).toMatchObject({
      submitting: false,
      result: null,
      error: expect.stringContaining('Could not contact the API'),
    });
  });
});
