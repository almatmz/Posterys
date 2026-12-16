import type { MediaAssessmentResult, View } from '../../../../../contracts/types';

export const IMAGE_REQUEST_TIMEOUT_MS = 30_000;
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

export interface ImageRequestState {
  submitting: boolean;
  result: MediaAssessmentResult | null;
  error: string;
}
const idle: ImageRequestState = { submitting: false, result: null, error: '' };
interface PendingRequest {
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isResult(value: unknown, view: View): value is MediaAssessmentResult {
  const result = object(value);
  const quality = object(result?.quality);
  const metrics = object(quality?.metrics);
  if (!result || !quality || !metrics) return false;
  return (
    result.schemaVersion === '0.1.0-draft' &&
    typeof result.assessmentId === 'string' &&
    result.assessmentId.length > 0 &&
    typeof result.createdAt === 'string' &&
    Number.isFinite(Date.parse(result.createdAt)) &&
    result.view === view &&
    result.state === 'NO_DATA' &&
    ['USABLE', 'DEGRADED', 'UNUSABLE'].includes(String(quality.imageStatus)) &&
    ['DETECTED', 'NOT_DETECTED', 'CHECKING', 'NOT_EVALUATED', 'ERROR'].includes(
      String(quality.personVisibility),
    ) &&
    quality.visibleLandmarkRatio === null &&
    ['width', 'height'].every(
      (key) => Number.isInteger(metrics[key]) && (metrics[key] as number) > 0,
    ) &&
    ['meanBrightness', 'contrastStdDev', 'edgeStdDev'].every(
      (key) =>
        typeof metrics[key] === 'number' && Number.isFinite(metrics[key]) && metrics[key] >= 0,
    ) &&
    stringArray(quality.reasons) &&
    stringArray(result.reasons) &&
    Array.isArray(result.measurements) &&
    result.measurements.length === 0 &&
    typeof result.pipelineVersion === 'string' &&
    result.pipelineVersion.length > 0
  );
}

/** Cancels superseded uploads and ignores responses even when transport cancellation is late. */
export class ImageAssessmentRequest {
  private state: ImageRequestState = idle;
  private pending: PendingRequest | null = null;
  private listeners = new Set<() => void>();

  constructor(
    // Native browser fetch needs its Window receiver when stored on an instance.
    private readonly fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
    private readonly timeoutMs = IMAGE_REQUEST_TIMEOUT_MS,
    private readonly baseUrl = API_BASE,
  ) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(state: ImageRequestState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  cancel() {
    const previous = this.pending;
    this.pending = null;
    if (previous) {
      clearTimeout(previous.timer);
      previous.controller.abort();
    }
    this.publish(idle);
  }

  async submit(file: File, view: View): Promise<void> {
    this.cancel();
    const controller = new AbortController();
    const pending: PendingRequest = {
      controller,
      timer: setTimeout(() => {
        if (this.pending !== pending) return;
        this.pending = null;
        controller.abort();
        this.publish({
          submitting: false,
          result: null,
          error: 'Image request timed out after 30 seconds. Try submitting again.',
        });
      }, this.timeoutMs),
    };
    this.pending = pending;
    this.publish({ submitting: true, result: null, error: '' });
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('view', view);
      form.append('consent_to_process', 'true');
      const response = await this.fetcher(`${this.baseUrl}/api/v1/assessments/images`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      if (this.pending !== pending) return;
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new Error(
          response.ok
            ? 'The API returned invalid JSON. Try submitting again.'
            : `The image request failed (HTTP ${response.status}).`,
        );
      }
      if (this.pending !== pending) return;
      if (!response.ok) {
        const error = object(body);
        const message = error?.message ?? object(error?.detail)?.message;
        throw new Error(
          typeof message === 'string'
            ? message
            : `The image request failed (HTTP ${response.status}).`,
        );
      }
      if (!isResult(body, view))
        throw new Error('The API returned an invalid image result. Try submitting again.');
      this.publish({ submitting: false, result: body, error: '' });
    } catch (error) {
      if (this.pending !== pending) return;
      this.publish({
        submitting: false,
        result: null,
        error:
          error instanceof TypeError
            ? 'Could not contact the API. Check the connection and try again.'
            : error instanceof Error
              ? error.message
              : 'The image request failed. Try submitting again.',
      });
    } finally {
      clearTimeout(pending.timer);
      if (this.pending === pending) this.pending = null;
    }
  }
}
