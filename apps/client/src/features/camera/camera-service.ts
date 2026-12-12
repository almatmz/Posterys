import type { CameraEvent, CameraEventType, CameraStatus } from '../../../../../contracts/types';

export interface CameraState {
  status: CameraStatus;
  stream: MediaStream | null;
  error: { code: string; message: string } | null;
  lastEvent: CameraEvent | null;
}

const errorMessages: Record<string, string> = {
  NotAllowedError:
    'Camera access was denied. Allow access in your browser or system settings, then try again.',
  NotFoundError: 'No camera was found. Connect a camera or try the sample image.',
  NotReadableError: 'The camera could not be opened. Close other camera apps and try again.',
  OverconstrainedError: 'This camera does not support the requested settings. Try another camera.',
  SecurityError: 'Camera access is blocked by the browser or operating system.',
  UnsupportedError: 'Camera access requires a supported browser on localhost or HTTPS.',
  TrackEndedError: 'The camera was disconnected or access was revoked. Reconnect it and try again.',
};

export class CameraService {
  private state: CameraState = { status: 'idle', stream: null, error: null, lastEvent: null };
  private listeners = new Set<() => void>();
  private generation = 0;
  private pending: Promise<void> | null = null;

  constructor(
    private readonly mediaDevices: Pick<MediaDevices, 'getUserMedia'> | undefined = globalThis
      .navigator?.mediaDevices,
  ) {}

  getSnapshot = (): CameraState => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(
    status: CameraStatus,
    type: CameraEventType,
    stream: MediaStream | null,
    error: CameraState['error'] = null,
  ) {
    this.state = {
      status,
      stream,
      error,
      lastEvent: {
        schemaVersion: '0.1.0-draft',
        type,
        status,
        timestampMs: performance.now(),
        occurredAt: new Date().toISOString(),
        errorCode: error?.code ?? null,
      },
    };
    this.listeners.forEach((listener) => listener());
  }

  private release() {
    this.state.stream?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
  }

  start(): Promise<void> {
    if (this.state.status === 'streaming') return Promise.resolve();
    if (this.state.status === 'paused') {
      this.state.stream?.getVideoTracks().forEach((track) => {
        track.enabled = true;
      });
      this.publish('streaming', 'resumed', this.state.stream);
      return Promise.resolve();
    }
    if (this.pending) return this.pending;
    const generation = ++this.generation;
    this.publish('requesting', 'start_requested', null);
    const request = (async () => {
      try {
        if (!this.mediaDevices)
          throw new DOMException('Camera API unavailable', 'UnsupportedError');
        const stream = await this.mediaDevices.getUserMedia({
          audio: false,
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        });
        // Permission prompts cannot be cancelled; release streams returned after Stop or unmount.
        if (generation !== this.generation) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (stream.getVideoTracks().length === 0) {
          stream.getTracks().forEach((track) => track.stop());
          throw new DOMException('No video track', 'NotFoundError');
        }
        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            if (generation !== this.generation) return;
            ++this.generation;
            this.release();
            this.publish('error', 'ended', null, {
              code: 'TrackEndedError',
              message: errorMessages.TrackEndedError,
            });
          };
        });
        this.publish('streaming', 'started', stream);
      } catch (error) {
        if (generation !== this.generation) return;
        const code =
          error && typeof error === 'object' && 'name' in error
            ? String(error.name)
            : 'CameraError';
        this.publish('error', 'failed', null, {
          code,
          message:
            errorMessages[code] ??
            'Camera access failed. Stop and try again, or use the sample image.',
        });
      }
    })();
    this.pending = request;
    void request.finally(() => {
      if (this.pending === request) this.pending = null;
    });
    return request;
  }

  pause() {
    if (this.state.status !== 'streaming') return;
    this.state.stream?.getVideoTracks().forEach((track) => {
      track.enabled = false;
    });
    this.publish('paused', 'paused', this.state.stream);
  }

  stop() {
    ++this.generation;
    this.pending = null;
    this.release();
    this.publish('idle', 'stopped', null);
  }
}
