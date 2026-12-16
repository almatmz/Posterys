import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSessionApi } from '../features/session/session-api';
import fixture from '../../../../fixtures/session-summary.json';

const request = {
  mode: 'seated' as const,
  pipelineVersion: fixture.pipelineVersion,
  clientRequestId: 'one-request',
};
const active = { ...fixture, endedAt: null };
afterEach(() => vi.useRealTimers());

describe('session HTTP adapter', () => {
  it('sends summaries only, validates settings and confirms the finish response', async () => {
    const finish = { assessedMs: 1000, unknownMs: 250, deviationCount: 1 };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(active))
      .mockResolvedValueOnce(
        Response.json({ ...fixture, ...finish, endedAt: '2026-01-01T01:00:00Z' }),
      );
    const api = createSessionApi('http://127.0.0.1:8000/', fetcher);
    expect(await api.create(request)).toEqual(active);
    expect(await api.finish(fixture.sessionId, finish)).toMatchObject(finish);
    expect(fetcher.mock.calls[0][0]).toBe('http://127.0.0.1:8000/sessions');
    expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual(request);
    expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string)).toEqual(finish);
    expect(fetcher.mock.calls[1][1]!.keepalive).toBe(true);
  });

  it.each([
    [Response.json({}), 'invalid summary'],
    [new Response('broken'), 'invalid JSON'],
    [new Response('Conflict', { status: 409 }), 'HTTP 409'],
    [Response.json({ ...active, mode: 'full_body' }), 'different session settings'],
  ])('rejects malformed and failed responses', async (response, message) => {
    const api = createSessionApi(
      'http://localhost',
      vi.fn<typeof fetch>().mockResolvedValue(response),
    );
    await expect(api.create(request)).rejects.toThrow(message);
  });

  it('rejects unconfirmed finish counters', async () => {
    const api = createSessionApi(
      'http://localhost',
      vi.fn<typeof fetch>().mockResolvedValue(Response.json(fixture)),
    );
    await expect(
      api.finish(fixture.sessionId, { assessedMs: 0, unknownMs: 0, deviationCount: 0 }),
    ).rejects.toThrow('did not confirm');
  });

  it('times out and aborts a pending request', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        }),
    );
    const failure = expect(
      createSessionApi('http://localhost', fetcher, 100).create(request),
    ).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(100);
    await failure;
    expect(fetcher.mock.calls[0][1]!.signal!.aborted).toBe(true);
  });
});
