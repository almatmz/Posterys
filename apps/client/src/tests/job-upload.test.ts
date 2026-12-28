import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeImageSize, uploadJob } from '../features/media/job-upload';

class Xhr {
  static instance: Xhr;
  upload = { onprogress: (_event: unknown) => {}, onload: () => {} };
  onload = () => {};
  onerror = () => {};
  onabort = () => {};
  status = 202;
  responseText = '{"accepted":true}';
  open = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => this.onabort());
  constructor() {
    Xhr.instance = this;
  }
}
beforeEach(() => {
  vi.stubGlobal('XMLHttpRequest', Xhr);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('XHR upload transport', () => {
  it('reports transport bytes, accepts unknown totals, and parses the acceptance reply', async () => {
    const progress = vi.fn();
    const form = new FormData();
    const pending = uploadJob('/jobs', form, new AbortController().signal, progress);
    const xhr = Xhr.instance;
    expect(xhr.open).toHaveBeenCalledWith('POST', '/jobs');
    expect(xhr.send).toHaveBeenCalledWith(form);
    xhr.upload.onprogress({ loaded: 20, total: 100, lengthComputable: true });
    xhr.upload.onprogress({ loaded: 40, total: 0, lengthComputable: false });
    expect(progress.mock.calls).toEqual([
      [20, 100],
      [40, null],
    ]);
    xhr.onload();
    await expect(pending).resolves.toEqual({ status: 202, body: { accepted: true } });
  });
  it('aborts a stalled upload after thirty seconds and resets the timeout on actual progress', async () => {
    vi.useFakeTimers();
    const pending = uploadJob('/jobs', new FormData(), new AbortController().signal, vi.fn());
    const rejected = expect(pending).rejects.toThrow('stalled');
    await vi.advanceTimersByTimeAsync(29_000);
    Xhr.instance.upload.onprogress({ loaded: 1, total: 10, lengthComputable: true });
    await vi.advanceTimersByTimeAsync(29_000);
    expect(Xhr.instance.abort).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    await rejected;
    expect(Xhr.instance.abort).toHaveBeenCalledTimes(1);
  });
  it('cancels transport and rejects a pre-aborted signal without sending', async () => {
    const controller = new AbortController();
    controller.abort(new Error('Explicit cancellation'));
    await expect(uploadJob('/jobs', new FormData(), controller.signal, vi.fn())).rejects.toThrow(
      'Explicit cancellation',
    );
    expect(Xhr.instance.send).not.toHaveBeenCalled();
    expect(Xhr.instance.abort).toHaveBeenCalledTimes(1);
  });
  it('preserves non-JSON HTTP errors but rejects malformed successful replies', async () => {
    const pending = uploadJob('/jobs', new FormData(), new AbortController().signal, vi.fn());
    Xhr.instance.status = 404;
    Xhr.instance.responseText = '<html>Not found</html>';
    Xhr.instance.onload();
    await expect(pending).resolves.toMatchObject({ status: 404 });
    const malformed = uploadJob('/jobs', new FormData(), new AbortController().signal, vi.fn());
    Xhr.instance.responseText = 'invalid';
    Xhr.instance.onload();
    await expect(malformed).rejects.toThrow('invalid JSON');
  });
});

describe('image preparation', () => {
  it('releases decoded resources even when the pixel limit fails', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({ width: 5001, height: 5000, close }));
    await expect(decodeImageSize(new File(['x'], 'input.jpg'))).rejects.toThrow('25 megapixels');
    expect(close).toHaveBeenCalledTimes(1);
  });
});
