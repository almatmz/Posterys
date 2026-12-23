import { afterEach, describe, expect, it, vi } from 'vitest';
import { PoseRuntime } from '../features/pose/pose-runtime';

class FakeWorker {
  static latest: FakeWorker;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message: string; preventDefault: () => void }) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    FakeWorker.latest = this;
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('pose lifecycle', () => {
  it('closes a bitmap when transfer fails before the worker takes ownership', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const runtime = new PoseRuntime();
    FakeWorker.latest.postMessage.mockImplementation(() => {
      throw new Error('Transfer failed');
    });
    const close = vi.fn();
    await expect(
      runtime.detect({ close } as unknown as ImageBitmap, 100, 'front', 'camera'),
    ).rejects.toThrow('Transfer failed');
    expect(close).toHaveBeenCalledOnce();
    expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce();
  });
  it('rejects in-flight inference when the camera page is closed', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const runtime = new PoseRuntime();
    const pending = runtime.detect(
      { close: vi.fn() } as unknown as ImageBitmap,
      100,
      'front',
      'camera',
    );
    const assertion = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    runtime.dispose();
    await assertion;
    expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce();
  });

  it('turns a worker failure into a recoverable error', async () => {
    vi.stubGlobal('Worker', FakeWorker);
    const runtime = new PoseRuntime();
    const pending = runtime.detect(
      { close: vi.fn() } as unknown as ImageBitmap,
      100,
      'front',
      'camera',
    );
    const assertion = expect(pending).rejects.toThrow('WASM failed');
    FakeWorker.latest.onerror!({ message: 'WASM failed', preventDefault: vi.fn() });
    await assertion;
    expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce();
  });

  it('times out a stalled worker and closes subsequent frames', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', FakeWorker);
    const runtime = new PoseRuntime();
    const pending = runtime.detect(
      { close: vi.fn() } as unknown as ImageBitmap,
      100,
      'front',
      'camera',
    );
    const assertion = expect(pending).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(45_000);
    await assertion;
    const close = vi.fn();
    await expect(
      runtime.detect({ close } as unknown as ImageBitmap, 200, 'front', 'camera'),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(close).toHaveBeenCalledOnce();
  });
});
