import type { FrameLightingMetrics } from '../../../../../contracts/types';

const SAMPLE_WIDTH = 64;
const SAMPLE_HEIGHT = 36;

let sharedCanvas: HTMLCanvasElement | null = null;
let sharedContext: CanvasRenderingContext2D | null = null;

function getSamplingContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!sharedCanvas) {
    sharedCanvas = document.createElement('canvas');
    sharedCanvas.width = SAMPLE_WIDTH;
    sharedCanvas.height = SAMPLE_HEIGHT;
    try {
      sharedContext = sharedCanvas.getContext('2d', { willReadFrequently: true });
    } catch {
      sharedContext = null;
    }
  }
  return sharedContext;
}

/**
 * Compute grayscale mean brightness and contrast standard deviation from RGBA pixel data
 * using Rec. 601 luminance weights to align with Pillow's `Image.convert("L")` on the API.
 */
export function computeLightingMetricsFromRgba(
  data: Uint8ClampedArray | number[],
): FrameLightingMetrics | null {
  const pixelCount = Math.floor(data.length / 4);
  if (pixelCount <= 0) return null;

  let sum = 0;
  let sumSquares = 0;

  for (let i = 0; i < pixelCount * 4; i += 4) {
    const luminance = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += luminance;
    sumSquares += luminance * luminance;
  }

  const meanBrightness = sum / pixelCount;
  const variance = Math.max(0, sumSquares / pixelCount - meanBrightness * meanBrightness);
  return {
    meanBrightness,
    contrastStdDev: Math.sqrt(variance),
  };
}

/**
 * Sample brightness and contrast locally from a video or image element using a small
 * downsampled canvas. Pixel data stays strictly on the device.
 */
export function sampleFrameLighting(
  source: HTMLVideoElement | HTMLImageElement | null,
): FrameLightingMetrics | null {
  if (!source) return null;
  if (source instanceof HTMLVideoElement) {
    if (source.readyState < 2 || source.videoWidth <= 0 || source.videoHeight <= 0) return null;
  } else if (!source.complete || source.naturalWidth <= 0 || source.naturalHeight <= 0) {
    return null;
  }

  const context = getSamplingContext();
  if (!context) return null;

  try {
    context.drawImage(source, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    const imageData = context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    return computeLightingMetricsFromRgba(imageData.data);
  } catch {
    return null;
  }
}
