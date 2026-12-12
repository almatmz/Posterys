import { describe, expect, it, vi } from 'vitest';
import { CameraService } from '../features/camera/camera-service';

function fakeStream() {
  const track = { stop: vi.fn(), enabled: true, onended: null as (() => void) | null };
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
});
