import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  inspectVideo,
  sampleVideo,
  sampleTimes,
  frameSize,
  validateVideoMetadata,
} from '../features/media/video-sampling';
import { validateMediaFile } from '../features/media/media-input';

function mp4() {
  const header = new Uint8Array(24);
  new DataView(header.buffer).setUint32(0, 24);
  header.set(new TextEncoder().encode('ftypisom'), 4);
  return new File([header], 'input.mp4', { type: 'video/mp4' });
}
function runtime(
  options: {
    badMetadata?: boolean;
    decodeError?: boolean;
    hangSeek?: boolean;
    hangEncode?: boolean;
    oversized?: boolean;
    noContext?: boolean;
    deferredSeek?: boolean;
  } = {},
) {
  const videos: FakeVideo[] = [];
  class FakeVideo extends EventTarget {
    duration = options.badMetadata ? 61 : 2.8;
    videoWidth = 1920;
    videoHeight = 1080;
    seeking = false;
    readyState = 2;
    src = '';
    muted = false;
    playsInline = false;
    preload = '';
    private position = 0;
    decodedPosition = 0;
    get currentTime() {
      return this.position;
    }
    set currentTime(value: number) {
      this.position = value;
      if (options.deferredSeek) {
        queueMicrotask(() => {
          this.dispatchEvent(new Event('loadeddata'));
          this.seeking = true;
          setTimeout(() => {
            this.decodedPosition = value;
            this.seeking = false;
            this.dispatchEvent(new Event('seeked'));
          }, 10);
        });
        return;
      }
      this.seeking = true;
      if (!options.hangSeek)
        queueMicrotask(() => {
          this.seeking = false;
          this.dispatchEvent(new Event('seeked'));
        });
    }
    pause = vi.fn();
    removeAttribute = vi.fn(() => {
      this.src = '';
    });
    load = vi.fn(() => {
      if (this.src)
        queueMicrotask(() =>
          this.dispatchEvent(new Event(options.decodeError ? 'error' : 'loadedmetadata')),
        );
    });
  }
  const decodedPositions: number[] = [];
  const draw = vi.fn((video: FakeVideo) => {
    decodedPositions.push(video.decodedPosition);
  });
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => (options.noContext ? null : { drawImage: draw }),
    toBlob: vi.fn((done: BlobCallback) => {
      if (!options.hangEncode)
        queueMicrotask(() =>
          done(
            new Blob([new Uint8Array(options.oversized ? 512 * 1024 + 1 : 8)], {
              type: 'image/jpeg',
            }),
          ),
        );
    }),
  };
  const revoke = vi.fn();
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: revoke });
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      if (tag === 'canvas') return canvas;
      const video = new FakeVideo();
      videos.push(video);
      return video;
    },
  });
  return { videos, canvas, revoke, draw, decodedPositions };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('bounded video input and sampling plan', () => {
  it('covers the full clip, caps long clips at thirty midpoints and preserves short clips', () => {
    expect(sampleTimes(100)).toEqual([50]);
    expect(sampleTimes(3000)).toEqual([500, 1500, 2500]);
    const capped = sampleTimes(60_000);
    expect(capped).toHaveLength(30);
    expect(capped[0]).toBe(1000);
    expect(capped.at(-1)).toBe(59_000);
    expect(capped.every((time, index) => index === 0 || time > capped[index - 1])).toBe(true);
  });
  it.each([NaN, Infinity, 0, -1, 60_001])('rejects unsupported duration %s', (durationMs) => {
    expect(() => sampleTimes(durationMs)).toThrow('duration');
  });
  it('limits source area and scales down proportionally without upscaling', () => {
    expect(frameSize({ width: 1920, height: 1080 })).toEqual({ width: 1280, height: 720 });
    expect(frameSize({ width: 1080, height: 1920 })).toEqual({ width: 720, height: 1280 });
    expect(frameSize({ width: 320, height: 240 })).toEqual({ width: 320, height: 240 });
    expect(() =>
      validateVideoMetadata({ durationMs: 1000, sourceSize: { width: 4096, height: 2160 } }),
    ).toThrow('resolution');
  });
  it('distinguishes supported jobs from the image-only quality check and rejects large/mislabelled inputs', () => {
    expect(validateMediaFile(mp4(), true)).toBe('');
    expect(validateMediaFile(mp4(), false)).toContain('JPEG or PNG');
    expect(validateMediaFile(new File([], 'empty.mp4'), true)).toContain('empty');
    expect(
      validateMediaFile(
        { name: 'huge.mp4', type: 'video/mp4', size: 100 * 1024 * 1024 + 1 } as File,
        true,
      ),
    ).toContain('100 MiB');
    expect(validateMediaFile(new File(['x'], 'webm.mp4', { type: 'video/webm' }), true)).toContain(
      'not labelled',
    );
  });
});

describe('video decoder and resource lifecycle', () => {
  it('waits for the requested seek instead of copying the previous loaded frame', async () => {
    const env = runtime({ deferredSeek: true });
    await sampleVideo(mp4(), new AbortController().signal, vi.fn());
    expect(env.decodedPositions).toEqual(sampleTimes(2800).map((time) => time / 1000));
    expect(env.revoke).toHaveBeenCalledTimes(1);
  });
  it('extracts ordered JPEGs with source/encoded sizes and reports completed frames, then releases resources', async () => {
    const env = runtime();
    const progress = vi.fn();
    const sampled = await sampleVideo(mp4(), new AbortController().signal, progress);
    expect(sampled.sourceSize).toEqual({ width: 1920, height: 1080 });
    expect(sampled.durationMs).toBe(2800);
    expect(sampled.frames).toHaveLength(3);
    expect(progress.mock.calls).toEqual([
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    sampled.frames.forEach(({ descriptor, blob }, index) => {
      expect(descriptor.index).toBe(index);
      expect(descriptor.filename).toBe(`frame-00${index}.jpg`);
      expect(descriptor.imageSize).toEqual({ width: 1280, height: 720 });
      expect(descriptor.timestampMs).toBeCloseTo(sampleTimes(2800)[index]);
      expect(blob.type).toBe('image/jpeg');
    });
    expect(env.draw).toHaveBeenCalledTimes(3);
    expect(env.videos[0].src).toBe('');
    expect(env.videos[0].pause).toHaveBeenCalled();
    expect(env.canvas.width).toBe(0);
    expect(env.canvas.height).toBe(0);
    expect(env.revoke).toHaveBeenCalledTimes(1);
  });
  it('aborts extraction between frames and frees the decoder and canvas', async () => {
    const env = runtime();
    const controller = new AbortController();
    await expect(
      sampleVideo(mp4(), controller.signal, (done) => {
        if (done === 1) controller.abort(new Error('Cancelled by user'));
      }),
    ).rejects.toThrow('Cancelled by user');
    expect(env.draw).toHaveBeenCalledTimes(1);
    expect(env.revoke).toHaveBeenCalledTimes(1);
    expect(env.canvas.width).toBe(0);
    expect(env.videos[0].src).toBe('');
  });
  it('checks the MP4 container instead of accepting a renamed file', async () => {
    const env = runtime();
    await expect(
      inspectVideo(new File(['not mp4'], 'renamed.mp4'), new AbortController().signal),
    ).rejects.toThrow('MP4 header');
    expect(env.videos).toHaveLength(0);
    expect(env.revoke).not.toHaveBeenCalled();
  });
  it.each([{ badMetadata: true }, { decodeError: true }])(
    'closes video after metadata/codec failure %j',
    async (options) => {
      const env = runtime(options);
      await expect(inspectVideo(mp4(), new AbortController().signal)).rejects.toThrow();
      expect(env.revoke).toHaveBeenCalledTimes(1);
      expect(env.videos[0].src).toBe('');
    },
  );
  it('fails bounded JPEG encoding rather than retaining oversized frames', async () => {
    const env = runtime({ oversized: true });
    await expect(sampleVideo(mp4(), new AbortController().signal, vi.fn())).rejects.toThrow(
      '512 KiB',
    );
    expect(env.canvas.toBlob).toHaveBeenCalledTimes(4);
    expect(env.revoke).toHaveBeenCalledTimes(1);
  });
  it.each([{ hangSeek: true }, { hangEncode: true }])(
    'bounds stalled seek/encoding and still cleans up %j',
    async (options) => {
      vi.useFakeTimers();
      const env = runtime(options);
      const result = expect(
        sampleVideo(mp4(), new AbortController().signal, vi.fn()),
      ).rejects.toThrow('timed out');
      await vi.advanceTimersByTimeAsync(10_001);
      await result;
      expect(env.revoke).toHaveBeenCalledTimes(1);
      expect(env.canvas.width).toBe(0);
    },
  );
  it('closes the video when canvas extraction is unavailable', async () => {
    const env = runtime({ noContext: true });
    await expect(sampleVideo(mp4(), new AbortController().signal, vi.fn())).rejects.toThrow(
      'frame extraction',
    );
    expect(env.revoke).toHaveBeenCalledTimes(1);
  });
});
