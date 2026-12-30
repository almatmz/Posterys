import type { MediaSize, SampledFrameDescriptor } from '../../../../../contracts/media-jobs';
import { validateMediaFile } from './media-input';

export const VIDEO_MAX_DURATION_MS = 60_000;
export const VIDEO_MAX_SOURCE_PIXELS = 3840 * 2160;
export const FRAME_MAX_BYTES = 512 * 1024;
export const FRAMES_MAX_BYTES = 15 * 1024 * 1024;
export interface VideoMetadata {
  durationMs: number;
  sourceSize: MediaSize;
}
export interface SampledVideo extends VideoMetadata {
  frames: { descriptor: SampledFrameDescriptor; blob: Blob }[];
}
export type SamplingProgress = (completed: number, total: number) => void;

export function validateVideoMetadata(metadata: VideoMetadata) {
  const {
    durationMs,
    sourceSize: { width, height },
  } = metadata;
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > VIDEO_MAX_DURATION_MS)
    throw new Error('Choose a video with a known duration between 0 and 60 seconds.');
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width * height > VIDEO_MAX_SOURCE_PIXELS
  )
    throw new Error(
      'Video resolution exceeds the supported 3840 × 2160 pixel area. Export a smaller video.',
    );
}
export function sampleTimes(durationMs: number): number[] {
  validateVideoMetadata({ durationMs, sourceSize: { width: 1, height: 1 } });
  const count = Math.min(30, Math.max(1, Math.ceil(durationMs / 1000)));
  return Array.from({ length: count }, (_, index) => ((index + 0.5) * durationMs) / count);
}
export function frameSize({ width, height }: MediaSize): MediaSize {
  const scale = Math.min(1, 1280 / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const decodeError = () =>
  new Error('This MP4 could not be decoded. Try exporting it as H.264 MP4 or choose another file.');

/** Every wait has its own deadline and removes all handlers when detached. */
function bounded<T>(
  signal: AbortSignal,
  start: (done: (value: T) => void, fail: (error: Error) => void) => () => void,
  timeoutMs = 10_000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let cleanup = () => {};
    let settled = false;
    const finish = (error?: unknown, value?: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      cleanup();
      if (error) reject(error);
      else resolve(value!);
    };
    const abort = () =>
      finish(signal.reason ?? new DOMException('Video preparation cancelled', 'AbortError'));
    const timer = setTimeout(
      () => finish(new Error('Video preparation timed out. Try a shorter or re-encoded MP4.')),
      timeoutMs,
    );
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }
    try {
      cleanup = start(
        (value) => finish(undefined, value),
        (error) => finish(error),
      );
    } catch (error) {
      finish(error);
    }
    // A synchronous event can complete while start is still installing handlers.
    if (settled) cleanup();
  });
}

async function checkContainer(file: File, signal: AbortSignal) {
  const error = validateMediaFile(file, true);
  if (error) throw new Error(error);
  if (!/\.mp4$/i.test(file.name)) throw decodeError();
  const bytes = await bounded<ArrayBuffer>(signal, (done, fail) => {
    void file
      .slice(0, 64 * 1024)
      .arrayBuffer()
      .then(done, () => fail(decodeError()));
    return () => {};
  });
  const data = new DataView(bytes);
  // Accept an ISO BMFF ftyp box near the beginning; reject renamed WebM/other files.
  for (let offset = 0; offset + 8 <= bytes.byteLength;) {
    let size = data.getUint32(offset);
    const type = String.fromCharCode(...new Uint8Array(bytes, offset + 4, 4));
    let header = 8;
    if (size === 1) {
      if (offset + 16 > bytes.byteLength) break;
      const extended = data.getBigUint64(offset + 8);
      if (extended > BigInt(bytes.byteLength)) break;
      size = Number(extended);
      header = 16;
    }
    if (size < header || offset + size > bytes.byteLength) break;
    if (type === 'ftyp' && size >= header + 8) return;
    offset += size;
  }
  throw new Error('The file has no supported MP4 header. Export it as a standard MP4 video.');
}

async function openVideo(file: File, signal: AbortSignal) {
  await checkContainer(file, signal);
  signal.throwIfAborted();
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  const close = () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  };
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  try {
    await bounded<void>(signal, (done, fail) => {
      const loaded = () => done();
      const error = () => fail(decodeError());
      video.addEventListener('loadedmetadata', loaded, { once: true });
      video.addEventListener('error', error, { once: true });
      video.src = url;
      video.load();
      return () => {
        video.removeEventListener('loadedmetadata', loaded);
        video.removeEventListener('error', error);
      };
    });
    const metadata = {
      durationMs: video.duration * 1000,
      sourceSize: { width: video.videoWidth, height: video.videoHeight },
    };
    validateVideoMetadata(metadata);
    return { video, metadata, close };
  } catch (error) {
    close();
    throw error;
  }
}

export async function inspectVideo(file: File, signal: AbortSignal): Promise<VideoMetadata> {
  const resource = await openVideo(file, signal);
  try {
    return resource.metadata;
  } finally {
    resource.close();
  }
}

function seek(video: HTMLVideoElement, milliseconds: number, signal: AbortSignal) {
  return bounded<void>(signal, (done, fail) => {
    const ready = () => {
      if (!video.seeking && video.readyState >= 2) done();
    };
    const error = () => fail(decodeError());
    video.addEventListener('seeked', ready);
    video.addEventListener('error', error);
    // Ready data can still belong to the previous position before seeking starts.
    // Wait for this seek's completion event before copying pixels into the canvas.
    video.currentTime = milliseconds / 1000;
    return () => {
      video.removeEventListener('seeked', ready);
      video.removeEventListener('error', error);
    };
  });
}

async function jpeg(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Blob> {
  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    const blob = await bounded<Blob>(signal, (done, fail) => {
      canvas.toBlob(
        (value) => (value ? done(value) : fail(new Error('Could not encode a sampled frame.'))),
        'image/jpeg',
        quality,
      );
      return () => {};
    });
    if (blob.size > 0 && blob.size <= FRAME_MAX_BYTES && blob.type === 'image/jpeg') return blob;
  }
  throw new Error('A sampled frame exceeds 512 KiB. Export a lower-resolution video.');
}

export async function sampleVideo(
  file: File,
  signal: AbortSignal,
  progress: SamplingProgress,
): Promise<SampledVideo> {
  const caller = signal;
  signal = AbortSignal.any([signal, AbortSignal.timeout(120_000)]);
  const resource = await openVideo(file, signal);
  let canvas: HTMLCanvasElement | undefined;
  try {
    canvas = document.createElement('canvas');
    const size = frameSize(resource.metadata.sourceSize);
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This runtime does not support video frame extraction.');
    const times = sampleTimes(resource.metadata.durationMs);
    const frames: SampledVideo['frames'] = [];
    let bytes = 0;
    progress(0, times.length);
    for (const [index, targetTimestampMs] of times.entries()) {
      signal.throwIfAborted();
      await seek(resource.video, targetTimestampMs, signal);
      const timestampMs = resource.video.currentTime * 1000;
      if (
        !Number.isFinite(timestampMs) ||
        timestampMs < 0 ||
        timestampMs >= resource.metadata.durationMs ||
        (index > 0 && timestampMs <= frames[index - 1].descriptor.timestampMs)
      )
        throw new Error(
          'This video cannot provide distinct sample positions. Export a standard MP4 video.',
        );
      context.drawImage(resource.video, 0, 0, size.width, size.height);
      const blob = await jpeg(canvas, signal);
      signal.throwIfAborted();
      bytes += blob.size;
      if (bytes > FRAMES_MAX_BYTES)
        throw new Error('Sampled frames exceed 15 MiB. Choose a smaller video.');
      frames.push({
        descriptor: {
          index,
          filename: `frame-${String(index).padStart(3, '0')}.jpg`,
          timestampMs,
          targetTimestampMs,
          imageSize: size,
        },
        blob,
      });
      progress(index + 1, times.length);
      // Yield between frames so cancellation and UI updates stay responsive.
      await bounded<void>(signal, (done) => {
        const timer = setTimeout(done, 0);
        return () => clearTimeout(timer);
      });
    }
    return { ...resource.metadata, frames };
  } catch (error) {
    if (!caller.aborted && signal.aborted)
      throw new Error(
        'Video preparation exceeded two minutes. Try a shorter or lower-resolution MP4.',
      );
    throw error;
  } finally {
    if (canvas) canvas.width = canvas.height = 0;
    resource.close();
  }
}
