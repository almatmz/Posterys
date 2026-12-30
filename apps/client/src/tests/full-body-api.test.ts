import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateFullBodyResult } from '../features/assessment/full-body-api';
import type { FullBodyResult } from '../features/assessment/full-body';

const result: FullBodyResult = {
  version: 'posterys-full-body-2d/0.1.0',
  view: 'front',
  timestampMs: 100,
  status: 'NO_DATA',
  measurements: [],
};

afterEach(() => vi.unstubAllGlobals());

describe('full-body API adapter', () => {
  it('sends derived data only and verifies the response', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal('fetch', fetcher);
    await validateFullBodyResult(result, new AbortController().signal);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(result);
    expect(fetcher.mock.calls[0][0]).toContain('/full-body/validate');
  });
  it('rejects failed or mismatched responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: false })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ ...result, status: 'AVAILABLE' }),
        }),
    );
    const signal = new AbortController().signal;
    await expect(validateFullBodyResult(result, signal)).rejects.toThrow();
    await expect(validateFullBodyResult(result, signal)).rejects.toThrow();
  });
});
