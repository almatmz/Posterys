import type { FullBodyResult } from './full-body';

export async function validateFullBodyResult(result: FullBodyResult, signal: AbortSignal) {
  const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const response = await fetch(`${base}/api/v1/assessments/full-body/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
    signal,
  });
  if (!response.ok) throw new Error('The API could not validate these measurements.');
  const data: unknown = await response.json();
  // A mismatched response must not be treated as confirmation.
  if (
    !data ||
    typeof data !== 'object' ||
    !('measurements' in data) ||
    !('version' in data) ||
    data.version !== result.version ||
    !('view' in data) ||
    data.view !== result.view ||
    !('status' in data) ||
    data.status !== result.status ||
    !('timestampMs' in data) ||
    data.timestampMs !== result.timestampMs ||
    JSON.stringify(data.measurements) !== JSON.stringify(result.measurements)
  ) {
    throw new Error('The API returned a different result.');
  }
}
