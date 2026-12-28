import type {
  MediaJob,
  MediaJobManifest,
  MediaJobResult,
  MediaSize,
} from '../../../../../contracts/media-jobs';
import type { View } from '../../../../../contracts/types';
import { decodeImageSize, uploadJob, type JobUploader } from './job-upload';
import { readMediaJob, readMediaJobResult, serviceError } from './media-job-validation';
import { isVideoFile, validateMediaFile } from './media-input';
import { sampleVideo, type SampledVideo } from './video-sampling';

type Phase = 'idle' | 'preparing' | 'uploading' | MediaJob['status'];
export interface MediaJobState {
  phase: Phase;
  uploadedBytes: number;
  totalBytes: number | null;
  job: MediaJob | null;
  result: MediaJobResult | null;
  error: string;
  cancellation: string;
  sampledFrames: number;
  sampleTotal: number;
}
const idle = (): MediaJobState => ({
  phase: 'idle',
  uploadedBytes: 0,
  totalBytes: null,
  job: null,
  result: null,
  error: '',
  cancellation: '',
  sampledFrames: 0,
  sampleTotal: 0,
});
export const isJobBusy = (phase: Phase) =>
  ['preparing', 'uploading', 'queued', 'processing'].includes(phase);
interface Attempt {
  file: File;
  view: View;
  key: string;
  manifest?: MediaJobManifest;
  job?: MediaJob;
  frames?: SampledVideo['frames'];
}
interface Dependencies {
  fetcher?: typeof fetch;
  uploader?: JobUploader;
  decode?: (file: File) => Promise<MediaSize>;
  sample?: typeof sampleVideo;
  uuid?: () => string;
  pollMs?: number;
  requestTimeoutMs?: number;
  processingTimeoutMs?: number;
  baseUrl?: string;
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener('abort', abort);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
}

/** Owns one UI operation; detached replies can clean up their original job only. */
export class MediaJobRequest {
  private state = idle();
  private listeners = new Set<() => void>();
  private operation: AbortController | null = null;
  private generation = 0;
  private attempt: Attempt | null = null;
  private readonly fetcher;
  private readonly uploader;
  private readonly decode;
  private readonly sample;
  private readonly uuid;
  private readonly pollMs;
  private readonly requestTimeoutMs;
  private readonly processingTimeoutMs;
  private readonly base;

  constructor(options: Dependencies = {}) {
    this.fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
    this.uploader = options.uploader ?? uploadJob;
    this.decode = options.decode ?? decodeImageSize;
    this.sample = options.sample ?? sampleVideo;
    this.uuid = options.uuid ?? (() => crypto.randomUUID());
    this.pollMs = options.pollMs ?? 1000;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 15_000;
    this.processingTimeoutMs = options.processingTimeoutMs ?? 300_000;
    this.base =
      (options.baseUrl ?? import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000').replace(
        /\/$/,
        '',
      ) + '/api/v1/assessment-jobs';
  }

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(patch: Partial<MediaJobState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  cancel(reset = true) {
    const previous = this.attempt;
    const busy = isJobBusy(this.state.phase);
    const localOnly = this.state.phase === 'preparing' && !previous?.manifest;
    this.generation++;
    this.operation?.abort(new DOMException('Operation cancelled', 'AbortError'));
    this.operation = null;
    this.attempt = null;
    this.publish(
      reset
        ? idle()
        : {
            phase: 'cancelled',
            error: '',
            result: null,
            cancellation: localOnly
              ? 'Preparation cancelled. Nothing was uploaded.'
              : previous?.job
                ? 'Stopped waiting. Requesting server cancellation…'
                : 'Stopped locally. If the upload reached the server, it may still be processed.',
          },
    );
    if (previous?.job && (busy || ['queued', 'processing'].includes(previous.job.status)))
      void this.cancelRemote(previous, reset ? -1 : this.generation);
  }

  private async json(url: string, signal: AbortSignal, method = 'GET') {
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(this.requestTimeoutMs)]);
    try {
      const response = await abortable(this.fetcher(url, { method, signal: bounded }), bounded);
      let body: unknown;
      try {
        body = await abortable(response.json(), bounded);
      } catch (error) {
        if (response.ok || bounded.aborted) throw error;
      }
      if (!response.ok) {
        if (response.status === 404)
          throw new Error('This assessment job is unavailable or has expired.');
        throw serviceError(response.status, body);
      }
      return body;
    } catch (error) {
      if (!signal.aborted && bounded.aborted)
        throw new Error('The processing service timed out. Retry to resume this job.');
      if (error instanceof TypeError)
        throw new Error(
          'Could not contact the processing service. Check the connection and retry.',
        );
      throw error;
    }
  }

  private async cancelRemote(attempt: Attempt, generation: number) {
    if (!attempt.job || !attempt.manifest) return;
    let cancellation: string;
    let updated: MediaJob | undefined;
    try {
      const body = await this.json(
        `${this.base}/${encodeURIComponent(attempt.job.jobId)}/cancel`,
        new AbortController().signal,
        'POST',
      );
      updated = readMediaJob(body, attempt.manifest, attempt.job);
      if (!['completed', 'failed', 'cancelled'].includes(updated.status))
        throw new Error('Cancellation is not confirmed.');
      cancellation =
        updated.status === 'cancelled'
          ? 'Server cancellation confirmed.'
          : `The server had already ${updated.status === 'completed' ? 'completed' : 'failed'} this job. Its result was discarded locally.`;
    } catch {
      cancellation = 'Could not confirm server cancellation. The job may still be processed.';
    }
    if (this.generation === generation && this.state.phase === 'cancelled')
      this.publish({ cancellation, ...(updated ? { job: updated } : {}) });
  }

  async submit(file: File, view: View): Promise<void> {
    this.cancel();
    this.attempt = { file, view, key: this.uuid() };
    await this.run(this.attempt);
  }

  async retry(): Promise<void> {
    if (!this.attempt || isJobBusy(this.state.phase)) return;
    const previous = this.attempt;
    if (previous.job?.status === 'failed' || previous.job?.status === 'cancelled')
      this.attempt = { file: previous.file, view: previous.view, key: this.uuid() };
    await this.run(this.attempt!);
  }

  private async run(attempt: Attempt) {
    const generation = ++this.generation;
    const controller = new AbortController();
    this.operation = controller;
    const active = () => this.generation === generation && !controller.signal.aborted;
    this.publish({ ...idle(), phase: 'preparing' });
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const inputError = validateMediaFile(attempt.file, true);
      if (inputError) throw new Error(inputError);
      if (!attempt.manifest) {
        if (isVideoFile(attempt.file)) {
          const sampled = await abortable(
            this.sample(attempt.file, controller.signal, (completed, total) => {
              if (active()) this.publish({ sampledFrames: completed, sampleTotal: total });
            }),
            controller.signal,
          );
          if (!active()) return;
          attempt.manifest = {
            schemaVersion: '0.1.0-draft',
            clientRequestId: attempt.key,
            consentToProcess: true,
            view: attempt.view,
            inputType: 'video',
            mimeType: 'video/mp4',
            durationMs: sampled.durationMs,
            sourceSize: sampled.sourceSize,
            samplingVersion: 'uniform-midpoints-v1',
            frames: sampled.frames.map((frame) => frame.descriptor),
          };
          attempt.frames = sampled.frames;
        } else {
          const size = await abortable(
            this.decode(attempt.file),
            AbortSignal.any([controller.signal, AbortSignal.timeout(this.requestTimeoutMs)]),
          );
          if (!active()) return;
          attempt.manifest = {
            schemaVersion: '0.1.0-draft',
            clientRequestId: attempt.key,
            consentToProcess: true,
            view: attempt.view,
            inputType: 'image',
            mimeType: /\.png$/i.test(attempt.file.name) ? 'image/png' : 'image/jpeg',
            sourceSize: size,
          };
        }
      }
      const manifest = attempt.manifest;
      if (manifest.inputType === 'video')
        this.publish({
          sampledFrames: manifest.frames.length,
          sampleTotal: manifest.frames.length,
        });
      if (!attempt.job) {
        const form = new FormData();
        form.append('manifest', JSON.stringify(manifest));
        if (manifest.inputType === 'video') {
          for (const frame of attempt.frames!)
            form.append('frames', frame.blob, frame.descriptor.filename);
        } else form.append('file', attempt.file);
        this.publish({ phase: 'uploading' });
        const upload = this.uploader(this.base, form, controller.signal, (loaded, total) => {
          if (active()) this.publish({ uploadedBytes: loaded, totalBytes: total });
        });
        // A transport that ignores abort can still reveal the original accepted job.
        void upload.then(
          (reply) => {
            if (active() || reply.status < 200 || reply.status >= 300) return;
            try {
              const job = readMediaJob(reply.body, manifest);
              if (job.status === 'queued' || job.status === 'processing')
                void this.cancelRemote({ ...attempt, job }, -1);
            } catch {
              /* Untrusted IDs are never used for cleanup requests. */
            }
          },
          () => {},
        );
        const reply = await abortable(upload, controller.signal);
        if (!active()) return;
        if (reply.status < 200 || reply.status >= 300) throw serviceError(reply.status, reply.body);
        attempt.job = readMediaJob(reply.body, manifest);
        attempt.frames = undefined;
      }
      deadline = setTimeout(
        () =>
          controller.abort(
            new Error('Processing exceeded five minutes. Retry to resume this job.'),
          ),
        this.processingTimeoutMs,
      );
      while (active() && attempt.job) {
        const current = attempt.job;
        this.publish({
          phase: current.status === 'completed' ? 'processing' : current.status,
          job: current,
        });
        if (current.status === 'failed') {
          this.publish({ error: current.error.message });
          break;
        }
        if (current.status === 'cancelled') {
          this.publish({ cancellation: 'The server cancelled this job.' });
          break;
        }
        if (current.status === 'completed') {
          // Keep the UI busy until the matching result has been parsed and checked.
          const body = await this.json(
            `${this.base}/${encodeURIComponent(current.jobId)}/result`,
            controller.signal,
          );
          if (!active()) return;
          this.publish({ phase: 'completed', result: readMediaJobResult(body, manifest, current) });
          attempt.frames = undefined;
          break;
        }
        await pause(this.pollMs, controller.signal);
        const body = await this.json(
          `${this.base}/${encodeURIComponent(current.jobId)}`,
          controller.signal,
        );
        if (!active()) return;
        attempt.job = readMediaJob(body, manifest, current);
      }
    } catch (error) {
      if (this.generation !== generation) return;
      this.publish({
        phase: 'failed',
        result: null,
        error:
          error instanceof Error ? error.message : 'The processing request failed. Please retry.',
      });
    } finally {
      clearTimeout(deadline);
      if (this.operation === controller) this.operation = null;
    }
  }
}
