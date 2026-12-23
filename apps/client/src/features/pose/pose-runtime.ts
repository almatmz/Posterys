import type { PoseFrame, View } from '../../../../../contracts/types';

export class PoseRuntime {
  private worker: Worker;
  private nextId = 0;
  private disposed = false;
  private pending = new Map<
    number,
    {
      resolve: (value: PoseFrame | undefined) => void;
      reject: (reason: Error) => void;
      timeout: ReturnType<typeof setTimeout>;
    }
  >();

  constructor() {
    this.worker = new Worker(new URL('./pose.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      const pending = this.pending.get(data.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(data.id);
      if (data.type === 'error') pending.reject(new Error(data.message));
      else pending.resolve(data.frame);
    };
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.fail(
        new Error(
          event.message ||
            'The pose worker could not start. Check model assets and browser support.',
        ),
      );
    };
  }

  private fail(error: Error) {
    for (const { reject, timeout } of this.pending.values()) {
      clearTimeout(timeout);
      reject(error);
    }
    this.pending.clear();
    this.worker.terminate();
    this.disposed = true;
  }

  private request(
    message: Record<string, unknown>,
    transfer: Transferable[] = [],
  ): Promise<PoseFrame | undefined> {
    if (this.disposed)
      return Promise.reject(new DOMException('Pose runtime stopped', 'AbortError'));
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => this.fail(new Error('Pose processing timed out. Stop and try again.')),
        45_000,
      );
      this.pending.set(id, { resolve, reject, timeout });
      try {
        this.worker.postMessage({ ...message, id }, transfer);
      } catch (error) {
        // A failed transfer leaves ownership with this thread.
        (message.bitmap as ImageBitmap | undefined)?.close();
        this.fail(
          error instanceof Error ? error : new Error('Could not send frame to pose worker'),
        );
      }
    });
  }

  async init() {
    const assetRoot = new URL(`${import.meta.env.BASE_URL}mediapipe/`, document.baseURI).href;
    await this.request({ type: 'init', assetRoot });
  }

  async detect(
    bitmap: ImageBitmap,
    timestampMs: number,
    view: View,
    source: 'camera' | 'sample',
  ): Promise<PoseFrame> {
    if (this.disposed) {
      bitmap.close();
      throw new DOMException('Pose runtime stopped', 'AbortError');
    }
    return (await this.request({ type: 'detect', bitmap, timestampMs, view, source }, [bitmap]))!;
  }

  dispose() {
    this.fail(new DOMException('Pose runtime stopped', 'AbortError'));
  }
}
