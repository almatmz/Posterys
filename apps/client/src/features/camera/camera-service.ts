import type { CameraEvent, CameraEventType, CameraStatus } from '../../../../../contracts/types';

export interface CameraState {
  status: CameraStatus;
  stream: MediaStream | null;
  error: { code: string; message: string } | null;
  lastEvent: CameraEvent | null;
  interrupted: boolean;
  devices: { deviceId: string; label: string }[];
  selectedDeviceId: string;
  deviceListError: string | null;
  refreshingDevices: boolean;
}

type CameraDevices = Pick<MediaDevices, 'getUserMedia'> &
  Partial<
    Pick<
      MediaDevices,
      'enumerateDevices' | 'addEventListener' | 'removeEventListener' | 'getSupportedConstraints'
    >
  >;

const errorMessages: Record<string, string> = {
  NotAllowedError:
    'Camera access was denied. Allow access in your browser or system settings, then try again.',
  NotFoundError: 'No camera was found. Connect a camera or try the sample image.',
  NotReadableError: 'The camera could not be opened. Close other camera apps and try again.',
  OverconstrainedError: 'This camera does not support the requested settings. Try another camera.',
  SecurityError: 'Camera access is blocked by the browser or operating system.',
  UnsupportedError: 'Camera access requires a supported browser on localhost or HTTPS.',
  TrackEndedError: 'The camera was disconnected or access was revoked. Reconnect it and try again.',
  SelectedCameraError: 'The selected camera is unavailable. Choose another camera and try again.',
};

export class CameraService {
  private state: CameraState = {
    status: 'idle',
    stream: null,
    error: null,
    lastEvent: null,
    interrupted: false,
    devices: [],
    selectedDeviceId: '',
    deviceListError: null,
    refreshingDevices: false,
  };
  private listeners = new Set<() => void>();
  private generation = 0;
  private pending: Promise<void> | null = null;
  private deviceGeneration = 0;

  constructor(
    private readonly mediaDevices: CameraDevices | undefined = globalThis.navigator?.mediaDevices,
  ) {}

  getSnapshot = (): CameraState => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<CameraState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  watchDevices() {
    const changed = () => void this.refreshDevices(true);
    this.mediaDevices?.addEventListener?.('devicechange', changed);
    void this.refreshDevices();
    return () => {
      ++this.deviceGeneration;
      this.mediaDevices?.removeEventListener?.('devicechange', changed);
    };
  }

  async refreshDevices(checkActive = false): Promise<void> {
    const generation = ++this.deviceGeneration;
    if (!this.mediaDevices?.enumerateDevices) {
      this.update({
        deviceListError: 'Camera selection is unavailable here. Start with the default camera.',
        refreshingDevices: false,
      });
      return;
    }
    this.update({ refreshingDevices: true, deviceListError: null });
    try {
      const available = await this.mediaDevices.enumerateDevices();
      if (generation !== this.deviceGeneration) return;
      const devices = available
        .filter((device) => device.kind === 'videoinput' && device.deviceId)
        .map((device, i) => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${i + 1}`,
        }));
      const activeId = this.state.stream?.getVideoTracks()[0]?.getSettings?.().deviceId;
      const disappeared =
        checkActive &&
        activeId &&
        this.state.devices.some((d) => d.deviceId === activeId) &&
        !devices.some((d) => d.deviceId === activeId);
      this.update({ devices, refreshingDevices: false });
      if (disappeared) this.endStream();
    } catch {
      if (generation !== this.deviceGeneration) return;
      this.update({
        refreshingDevices: false,
        deviceListError:
          'The camera list could not be refreshed. Retry, or start with the default camera.',
      });
    }
  }

  selectDevice(deviceId: string): boolean {
    if (['requesting', 'streaming', 'paused'].includes(this.state.status)) return false;
    if (deviceId && !this.state.devices.some((device) => device.deviceId === deviceId))
      return false;
    this.update({ selectedDeviceId: deviceId, error: null });
    return true;
  }

  private endStream() {
    ++this.generation;
    this.release();
    this.publish('error', 'ended', null, {
      code: 'TrackEndedError',
      message: errorMessages.TrackEndedError,
    });
  }

  private publish(
    status: CameraStatus,
    type: CameraEventType,
    stream: MediaStream | null,
    error: CameraState['error'] = null,
  ) {
    this.state = {
      ...this.state,
      status,
      stream,
      error,
      interrupted: status === 'paused' ? this.state.interrupted : false,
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
      track.onmute = null;
      track.onunmute = null;
      track.stop();
    });
  }

  start(): Promise<void> {
    if (this.state.status === 'streaming') return Promise.resolve();
    if (this.state.status === 'paused') {
      this.state.stream?.getVideoTracks().forEach((track) => {
        track.enabled = true;
      });
      const interrupted = this.state.interrupted;
      this.publish('streaming', 'resumed', this.state.stream);
      if (interrupted) this.update({ interrupted });
      return Promise.resolve();
    }
    if (this.pending) return this.pending;
    const generation = ++this.generation;
    const selectedDeviceId = this.state.selectedDeviceId;
    this.publish('requesting', 'start_requested', null);
    const request = (async () => {
      try {
        if (!this.mediaDevices)
          throw new DOMException('Camera API unavailable', 'UnsupportedError');
        const stream = await this.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            ...(selectedDeviceId
              ? { deviceId: { exact: selectedDeviceId } }
              : { facingMode: 'user' }),
          },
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
        if (stream.getVideoTracks().some((track) => track.readyState === 'ended')) {
          stream.getTracks().forEach((track) => track.stop());
          throw new DOMException('The camera stream already ended', 'TrackEndedError');
        }
        const actualId = stream.getVideoTracks()[0].getSettings?.().deviceId;
        if (
          selectedDeviceId &&
          selectedDeviceId !== 'default' &&
          actualId &&
          actualId !== selectedDeviceId
        ) {
          stream.getTracks().forEach((track) => track.stop());
          throw new DOMException('Selected device was not opened', 'SelectedCameraError');
        }
        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            if (generation !== this.generation) return;
            this.endStream();
          };
          track.onmute = () => {
            if (generation === this.generation) this.update({ interrupted: true });
          };
          track.onunmute = () => {
            if (generation === this.generation) this.update({ interrupted: false });
          };
        });
        this.publish('streaming', 'started', stream);
        void this.refreshDevices();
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
