import type {
  AssessmentResult,
  SessionCreate,
  SessionFinish,
  SessionSummary,
} from '../../../../../contracts/types';
import { assessmentPipelineVersion } from '../assessment/pipeline';
import type { SessionApi } from './session-api';

export const ASSESSMENT_FRESHNESS_MS = 1_000;
type Activity = 'running' | 'paused' | 'stopped';
interface LocalSession {
  request: SessionCreate;
  activity: Activity;
  counters: SessionFinish;
  pausedMs: number;
  lastAccounted: number;
  acceptFramesAfter: number;
  lastFrame: number;
  classification: AssessmentResult['state'];
  validUntil: number;
  remote: SessionSummary | null;
  saved: boolean;
  error: string | null;
  inFlight: Promise<void> | null;
  finishPayload: SessionFinish | null;
}

export interface LiveSessionState {
  activity: Activity | 'idle';
  synchronization: 'idle' | 'creating' | 'active' | 'finishing' | 'finished' | 'error';
  summary: SessionSummary | null;
  counters: SessionFinish;
  pausedMs: number;
  pendingCount: number;
  errors: string[];
}
const emptyCounters = (): SessionFinish => ({ assessedMs: 0, unknownMs: 0, deviationCount: 0 });

/** Owns local timing and pending summaries independently of the camera page. */
export class LiveSessionController {
  private sessions = new Set<LocalSession>();
  private current: LocalSession | null = null;
  private latest: LocalSession | null = null;
  private listeners = new Set<() => void>();
  private snapshot: LiveSessionState = {
    activity: 'idle',
    synchronization: 'idle',
    summary: null,
    counters: emptyCounters(),
    pausedMs: 0,
    pendingCount: 0,
    errors: [],
  };

  constructor(
    private readonly api: SessionApi,
    private readonly now: () => number = () => performance.now(),
    private readonly makeId: () => string = () => crypto.randomUUID(),
  ) {}

  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish() {
    const record = this.latest;
    this.snapshot = {
      activity: record?.activity ?? 'idle',
      synchronization: !record
        ? 'idle'
        : record.error
          ? 'error'
          : record.saved
            ? 'finished'
            : !record.remote
              ? 'creating'
              : record.activity === 'stopped'
                ? 'finishing'
                : 'active',
      summary: record?.remote ?? null,
      counters: { ...(record?.counters ?? emptyCounters()) },
      pausedMs: record?.pausedMs ?? 0,
      pendingCount: [...this.sessions].filter((item) => item.activity === 'stopped' && !item.saved)
        .length,
      errors: [...this.sessions].flatMap((item) => (item.error ? [item.error] : [])),
    };
    this.listeners.forEach((listener) => listener());
  }

  private advance(record: LocalSession, now: number) {
    const elapsed = Math.max(0, now - record.lastAccounted);
    if (record.activity === 'paused') record.pausedMs += elapsed;
    if (record.activity === 'running') {
      const assessed =
        record.classification === 'NO_DATA'
          ? 0
          : Math.max(0, Math.min(now, record.validUntil) - record.lastAccounted);
      record.counters.assessedMs += assessed;
      record.counters.unknownMs += elapsed - assessed;
    }
    record.lastAccounted = now;
  }

  start(): Promise<void> {
    if (this.current) {
      this.resume();
      return this.current.inFlight ?? Promise.resolve();
    }
    const now = this.now();
    if (this.latest?.saved) this.sessions.delete(this.latest);
    const record: LocalSession = {
      request: {
        mode: 'seated',
        pipelineVersion: assessmentPipelineVersion(),
        clientRequestId: this.makeId(),
      },
      activity: 'running',
      counters: emptyCounters(),
      pausedMs: 0,
      lastAccounted: now,
      acceptFramesAfter: now,
      lastFrame: -Infinity,
      classification: 'NO_DATA',
      validUntil: now,
      remote: null,
      saved: false,
      error: null,
      inFlight: null,
      finishPayload: null,
    };
    this.current = this.latest = record;
    this.sessions.add(record);
    return this.synchronize(record);
  }

  pause() {
    if (!this.current || this.current.activity !== 'running') return;
    this.advance(this.current, this.now());
    this.current.activity = 'paused';
    this.current.classification = 'NO_DATA';
    this.publish();
  }

  resume() {
    if (!this.current || this.current.activity !== 'paused') return;
    const now = this.now();
    this.advance(this.current, now);
    this.current.activity = 'running';
    this.current.acceptFramesAfter = now;
    this.publish();
  }

  clearAssessment() {
    if (!this.current) return;
    const now = this.now();
    this.advance(this.current, now);
    this.current.classification = 'NO_DATA';
    this.current.acceptFramesAfter = now;
    this.publish();
  }

  observe(result: AssessmentResult | null) {
    const record = this.current;
    if (!record || record.activity !== 'running') return;
    if (!result) {
      this.clearAssessment();
      return;
    }
    const now = this.now();
    if (
      !Number.isFinite(result.timestampMs) ||
      result.timestampMs < record.acceptFramesAfter ||
      result.timestampMs <= record.lastFrame ||
      result.timestampMs > now
    )
      return;
    this.advance(record, now);
    const previous = now < record.validUntil ? record.classification : 'NO_DATA';
    record.lastFrame = result.timestampMs;
    record.validUntil = result.timestampMs + ASSESSMENT_FRESHNESS_MS;
    record.classification = record.validUntil > now ? result.state : 'NO_DATA';
    if (record.classification === 'DEVIATION' && previous !== 'DEVIATION') {
      record.counters.deviationCount += 1;
    }
    this.publish();
  }

  tick() {
    if (!this.current) return;
    this.advance(this.current, this.now());
    this.publish();
  }

  stop(): Promise<void> {
    const record = this.current;
    if (!record) return Promise.resolve();
    this.advance(record, this.now());
    record.activity = 'stopped';
    record.counters.assessedMs = Math.round(record.counters.assessedMs);
    record.counters.unknownMs = Math.round(record.counters.unknownMs);
    record.finishPayload = { ...record.counters };
    this.current = null;
    this.publish();
    return this.synchronize(record);
  }

  async retry() {
    await Promise.all(
      [...this.sessions].filter((record) => record.error).map((record) => this.synchronize(record)),
    );
  }

  private synchronize(record: LocalSession): Promise<void> {
    if (record.inFlight) return record.inFlight;
    if (record.saved) return Promise.resolve();
    record.error = null;
    // Keep creation alive after Stop: a late server ID still needs its finish request.
    const task = Promise.resolve()
      .then(async () => {
        if (!record.remote) {
          const remote = await this.api.create(record.request);
          if (remote.endedAt !== null && record.activity !== 'stopped') {
            throw new Error(
              'The server returned an already finished session. Stop and start again.',
            );
          }
          record.remote = remote;
          this.publish();
        }
        if (record.finishPayload) {
          record.remote = await this.api.finish(record.remote.sessionId, record.finishPayload);
          record.saved = true;
        }
      })
      .catch((error: unknown) => {
        record.error = error instanceof Error ? error.message : 'Session synchronization failed.';
      })
      .finally(() => {
        record.inFlight = null;
        if (record.saved && record !== this.latest) this.sessions.delete(record);
        this.publish();
        if (record.finishPayload && !record.saved && !record.error) void this.synchronize(record);
      });
    record.inFlight = task;
    this.publish();
    return task;
  }
}
