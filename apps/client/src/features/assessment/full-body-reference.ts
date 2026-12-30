import type { FullBodyKey, FullBodyResult } from './full-body';

export type FullBodyReference = {
  view: FullBodyResult['view'];
  values: Partial<Record<FullBodyKey, number>>;
};
const lineKeys = new Set<FullBodyKey>(['shoulderTilt', 'pelvicTilt']);

// Unoriented lines repeat every 180 degrees.
export function metricDifference(key: FullBodyKey, value: number, reference: number) {
  const delta = value - reference;
  return lineKeys.has(key) ? ((((delta + 90) % 180) + 180) % 180) - 90 : delta;
}

/** Median reference from stable, same-view observations. No inferred values for missing metrics. */
export function buildFullBodyReference(
  frames: FullBodyResult[],
  { minSamples = 15, minDurationMs = 3000, maxSpreadDeg = 6, maxGapMs = 1000 } = {},
): FullBodyReference | null {
  if (
    !Number.isInteger(minSamples) ||
    minSamples < 2 ||
    !Number.isFinite(minDurationMs) ||
    minDurationMs <= 0 ||
    !Number.isFinite(maxSpreadDeg) ||
    maxSpreadDeg <= 0 ||
    !Number.isFinite(maxGapMs) ||
    maxGapMs <= 0
  )
    throw new RangeError('Invalid reference settings');
  if (frames.length < minSamples) return null;
  const first = frames[0],
    last = frames[frames.length - 1];
  if (!Number.isFinite(first.timestampMs) || last.timestampMs - first.timestampMs < minDurationMs)
    return null;
  for (let i = 0; i < frames.length; i++) {
    if (
      frames[i].view !== first.view ||
      frames[i].version !== first.version ||
      !Number.isFinite(frames[i].timestampMs) ||
      frames[i].status === 'NO_DATA' ||
      (i > 0 &&
        (frames[i].timestampMs <= frames[i - 1].timestampMs ||
          frames[i].timestampMs - frames[i - 1].timestampMs > maxGapMs))
    )
      return null;
  }
  const reference: FullBodyReference['values'] = {};
  for (const metric of first.measurements) {
    if (!metric.available || metric.value === null) continue;
    const anchor = metric.value;
    const values: number[] = [];
    for (const frame of frames) {
      const m = frame.measurements.find((item) => item.key === metric.key);
      if (!m?.available || m.value === null || !Number.isFinite(m.value)) break;
      values.push(anchor + metricDifference(metric.key, m.value, anchor));
    }
    if (values.length !== frames.length) continue;
    if (Math.max(...values) - Math.min(...values) > maxSpreadDeg) continue;
    values.sort((a, b) => a - b);
    const mid = Math.floor(values.length / 2);
    const median = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
    reference[metric.key] = lineKeys.has(metric.key)
      ? metricDifference(metric.key, median, 0)
      : median;
  }
  return Object.keys(reference).length ? { view: first.view, values: reference } : null;
}

export function compareFullBodyReference(result: FullBodyResult, reference: FullBodyReference) {
  return result.measurements.map((m) => ({
    key: m.key,
    deltaDeg:
      result.view === reference.view &&
      m.available &&
      m.value !== null &&
      reference.values[m.key] !== undefined
        ? metricDifference(m.key, m.value, reference.values[m.key]!)
        : null,
  }));
}
