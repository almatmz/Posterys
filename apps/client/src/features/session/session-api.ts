import type { SessionCreate, SessionFinish, SessionSummary } from '../../../../../contracts/types';

export interface SessionApi {
  create(request: SessionCreate): Promise<SessionSummary>;
  finish(sessionId: string, request: SessionFinish): Promise<SessionSummary>;
}

function isSummary(value: unknown): value is SessionSummary {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return (
    data.schemaVersion === '0.1.0-draft' &&
    typeof data.sessionId === 'string' &&
    data.sessionId.length > 0 &&
    typeof data.startedAt === 'string' &&
    Number.isFinite(Date.parse(data.startedAt)) &&
    (data.endedAt === null ||
      (typeof data.endedAt === 'string' && Number.isFinite(Date.parse(data.endedAt)))) &&
    (data.mode === 'seated' || data.mode === 'full_body') &&
    typeof data.pipelineVersion === 'string' &&
    data.pipelineVersion.length > 0 &&
    ['assessedMs', 'unknownMs', 'deviationCount'].every(
      (key) => typeof data[key] === 'number' && Number.isFinite(data[key]) && data[key] >= 0,
    ) &&
    Number.isInteger(data.deviationCount)
  );
}

export function createSessionApi(
  baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  fetcher: typeof fetch = globalThis.fetch,
  timeoutMs = 10_000,
): SessionApi {
  const base = baseUrl.replace(/\/$/, '');
  async function post(path: string, body: SessionCreate | SessionFinish) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
        keepalive: true,
      });
      if (!response.ok) throw new Error(`Session API returned HTTP ${response.status}.`);
      const summary: unknown = await response.json();
      if (!isSummary(summary)) throw new Error('Session API returned an invalid summary.');
      return summary;
    } catch (error) {
      if (controller.signal.aborted)
        throw new Error('Session API timed out. Retry synchronization.');
      if (error instanceof TypeError) {
        throw new Error('Session API is unavailable. Local monitoring can continue.');
      }
      if (error instanceof SyntaxError) throw new Error('Session API returned invalid JSON.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  return {
    async create(request) {
      const summary = await post('/sessions', request);
      if (summary.mode !== request.mode || summary.pipelineVersion !== request.pipelineVersion) {
        throw new Error('Session API returned different session settings.');
      }
      return summary;
    },
    async finish(sessionId, request) {
      const summary = await post(`/sessions/${encodeURIComponent(sessionId)}/finish`, request);
      if (
        summary.sessionId !== sessionId ||
        !summary.endedAt ||
        summary.assessedMs !== request.assessedMs ||
        summary.unknownMs !== request.unknownMs ||
        summary.deviationCount !== request.deviationCount
      ) {
        throw new Error('Session API did not confirm the submitted summary.');
      }
      return summary;
    },
  };
}
