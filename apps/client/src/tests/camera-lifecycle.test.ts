import { describe, expect, it, vi } from 'vitest';
import { CameraService } from '../features/camera/camera-service';

function fakeStream(deviceId = 'camera-one') {
  const track = {
    stop: vi.fn(),
    enabled: true,
    readyState: 'live' as MediaStreamTrackState,
    getSettings: () => ({ deviceId }),
    onended: null as (() => void) | null,
    onmute: null as (() => void) | null,
    onunmute: null as (() => void) | null,
  };
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;
  return { track, stream };
}

describe('camera lifecycle', () => {
  it('releases a late permission result after Stop', async () => {
    const { stream, track } = fakeStream();
    let resolve!: (stream: MediaStream) => void;
    const service = new CameraService({
      getUserMedia: vi.fn(
        () =>
          new Promise<MediaStream>((done) => {
            resolve = done;
          }),
      ),
    });
    const pending = service.start();
    expect(service.getSnapshot().status).toBe('requesting');
    service.stop();
    resolve(stream);
    await pending;
    expect(track.stop).toHaveBeenCalledOnce();
    expect(service.getSnapshot().status).toBe('idle');
    expect(service.getSnapshot().stream).toBeNull();
  });

  it('does not let an old request overwrite a restarted camera', async () => {
    const old = fakeStream();
    const current = fakeStream();
    let resolve!: (stream: MediaStream) => void;
    const getUserMedia = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce(current.stream);
    const service = new CameraService({ getUserMedia });
    const first = service.start();
    service.stop();
    await service.start();
    resolve(old.stream);
    await first;
    expect(service.getSnapshot().stream).toBe(current.stream);
    expect(old.track.stop).toHaveBeenCalledOnce();
    expect(current.track.stop).not.toHaveBeenCalled();
    service.stop();
  });

  it('deduplicates start and releases all tracks on Stop', async () => {
    const { stream, track } = fakeStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    const service = new CameraService({ getUserMedia });
    await Promise.all([service.start(), service.start()]);
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }));
    service.stop();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(track.onended).toBeNull();
  });

  it('pauses inference input and resumes without another permission request', async () => {
    const { stream, track } = fakeStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    const service = new CameraService({ getUserMedia });
    await service.start();
    service.pause();
    expect(track.enabled).toBe(false);
    expect(service.getSnapshot().lastEvent?.type).toBe('paused');
    await service.start();
    expect(track.enabled).toBe(true);
    expect(service.getSnapshot().lastEvent?.type).toBe('resumed');
    expect(getUserMedia).toHaveBeenCalledOnce();
    service.stop();
  });

  it('allows retry after denial and handles camera disconnection', async () => {
    const { stream, track } = fakeStream();
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
      .mockResolvedValueOnce(stream);
    const service = new CameraService({ getUserMedia });
    await service.start();
    expect(service.getSnapshot().error?.code).toBe('NotAllowedError');
    await service.start();
    expect(service.getSnapshot().status).toBe('streaming');
    track.onended!();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(service.getSnapshot().stream).toBeNull();
    expect(service.getSnapshot().error?.code).toBe('TrackEndedError');
  });

  it('uses the explicitly selected camera and requires Stop before switching', async () => {
    const current = fakeStream('camera-two');
    const getUserMedia = vi.fn().mockResolvedValue(current.stream);
    const service = new CameraService({
      getUserMedia,
      enumerateDevices: vi.fn().mockResolvedValue([
        { kind: 'videoinput', deviceId: 'camera-one', label: '' },
        { kind: 'audioinput', deviceId: 'microphone', label: 'Microphone' },
        { kind: 'videoinput', deviceId: 'camera-two', label: 'USB camera' },
      ]),
    });
    await service.refreshDevices();
    expect(service.getSnapshot().devices).toEqual([
      { deviceId: 'camera-one', label: 'Camera 1' },
      { deviceId: 'camera-two', label: 'USB camera' },
    ]);
    expect(service.selectDevice('camera-two')).toBe(true);
    await service.start();
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        deviceId: { exact: 'camera-two' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    expect(service.selectDevice('camera-one')).toBe(false);
    service.pause();
    expect(service.selectDevice('camera-one')).toBe(false);
    service.stop();
    expect(service.selectDevice('camera-one')).toBe(true);
  });

  it('does not silently open a different camera when an explicit selection is unavailable', async () => {
    const wrong = fakeStream('unexpected-camera');
    const service = new CameraService({
      getUserMedia: vi.fn().mockResolvedValue(wrong.stream),
      enumerateDevices: vi
        .fn()
        .mockResolvedValue([{ kind: 'videoinput', deviceId: 'wanted', label: 'Wanted' }]),
    });
    await service.refreshDevices();
    service.selectDevice('wanted');
    await service.start();
    expect(service.getSnapshot().status).toBe('error');
    expect(service.getSnapshot().error?.code).toBe('SelectedCameraError');
    expect(wrong.track.stop).toHaveBeenCalledOnce();
    expect(service.getSnapshot().stream).toBeNull();
  });

  it('keeps default capture usable when device enumeration fails', async () => {
    const camera = fakeStream();
    const service = new CameraService({
      getUserMedia: vi.fn().mockResolvedValue(camera.stream),
      enumerateDevices: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
    });
    await service.refreshDevices();
    expect(service.getSnapshot().deviceListError).toContain('could not be refreshed');
    await service.start();
    expect(service.getSnapshot().status).toBe('streaming');
    service.stop();
  });

  it('ignores an older device-list response', async () => {
    let first!: (value: MediaDeviceInfo[]) => void;
    const enumerateDevices = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<MediaDeviceInfo[]>((done) => {
            first = done;
          }),
      )
      .mockResolvedValueOnce([{ kind: 'videoinput', deviceId: 'new', label: 'New camera' }]);
    const service = new CameraService({ getUserMedia: vi.fn(), enumerateDevices });
    const pending = service.refreshDevices();
    await service.refreshDevices();
    first([]);
    await pending;
    expect(service.getSnapshot().devices[0]?.deviceId).toBe('new');
  });

  it('stops a removed camera without silently switching and removes the device listener', async () => {
    const events = new EventTarget();
    const camera = fakeStream();
    const enumerateDevices = vi
      .fn()
      .mockResolvedValue([{ kind: 'videoinput', deviceId: 'camera-one', label: 'Camera' }]);
    const getUserMedia = vi.fn().mockResolvedValue(camera.stream);
    const removeEventListener = vi.fn(events.removeEventListener.bind(events));
    const service = new CameraService({
      getUserMedia,
      enumerateDevices,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener,
    });
    const unwatch = service.watchDevices();
    await service.refreshDevices();
    service.selectDevice('camera-one');
    await service.start();
    await service.refreshDevices();
    enumerateDevices.mockResolvedValue([]);
    events.dispatchEvent(new Event('devicechange'));
    await vi.waitFor(() => expect(service.getSnapshot().status).toBe('error'));
    expect(camera.track.stop).toHaveBeenCalledOnce();
    expect(service.getSnapshot().selectedDeviceId).toBe('camera-one');
    expect(getUserMedia).toHaveBeenCalledOnce();
    unwatch();
    expect(removeEventListener).toHaveBeenCalledWith('devicechange', expect.any(Function));
  });

  it('reports temporary interruption without changing camera events or losing the allocated stream', async () => {
    const camera = fakeStream();
    const service = new CameraService({ getUserMedia: vi.fn().mockResolvedValue(camera.stream) });
    await service.start();
    const started = service.getSnapshot().lastEvent;
    camera.track.onmute!();
    expect(service.getSnapshot().interrupted).toBe(true);
    expect(service.getSnapshot().lastEvent).toBe(started);
    service.pause();
    await service.start();
    expect(service.getSnapshot().interrupted).toBe(true);
    camera.track.onunmute!();
    expect(service.getSnapshot().interrupted).toBe(false);
    expect(service.getSnapshot().stream).toBe(camera.stream);
    service.stop();
    expect(camera.track.onmute).toBeNull();
    expect(camera.track.onunmute).toBeNull();
  });

  it('rejects a stream which already ended before permission resolved', async () => {
    const camera = fakeStream();
    camera.track.readyState = 'ended';
    const service = new CameraService({ getUserMedia: vi.fn().mockResolvedValue(camera.stream) });
    await service.start();
    expect(service.getSnapshot().error?.code).toBe('TrackEndedError');
    expect(camera.track.stop).toHaveBeenCalledOnce();
  });
});
