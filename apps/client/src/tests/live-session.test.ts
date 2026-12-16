import { describe, expect, it, vi } from 'vitest';
import type { AssessmentResult, SessionCreate, SessionSummary } from '../../../../contracts/types';
import { LiveSessionController } from '../features/session/live-session';
import type { SessionApi } from '../features/session/session-api';

function summary(request: SessionCreate, sessionId = 'server-1'): SessionSummary {
  return {
    schemaVersion: '0.1.0-draft',
    sessionId,
    mode: request.mode,
    pipelineVersion: request.pipelineVersion,
    startedAt: '2026-01-01T00:00:00Z',
    endedAt: null,
    assessedMs: 0,
    unknownMs: 0,
    deviationCount: 0,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function setup() {
  let now = 0;
  let counter = 0;
  const api = {
    create: vi
      .fn<SessionApi['create']>()
      .mockImplementation(async (request) => summary(request, `server-${request.clientRequestId}`)),
    finish: vi.fn<SessionApi['finish']>().mockImplementation(async (sessionId, request) => ({
      ...summary({ mode: 'seated', pipelineVersion: 'test' }, sessionId),
      ...request,
      endedAt: '2026-01-01T00:01:00Z',
    })),
  };
  const controller = new LiveSessionController(
    api,
    () => now,
    () => String(++counter),
  );
  const at = (time: number) => {
    now = time;
  };
  const frame = (state: AssessmentResult['state'], timestampMs = now) =>
    controller.observe({
      schemaVersion: '0.1.0-draft',
      timestampMs,
      state,
      measurements: [],
      reasons: [],
      pipelineVersion: 'test',
    });
  return { api, controller, at, frame };
}

describe('live session lifecycle', () => {
  it('creates once and retains the ID and counters across Pause/Resume', async () => {
    const { api, controller, at, frame } = setup();
    await controller.start();
    await controller.start();
    at(100);
    frame('WITHIN_REFERENCE');
    at(400);
    controller.pause();
    at(1400);
    await controller.start();
    frame('DEVIATION', 300); // Late inference from before Pause must not count.
    at(1500);
    frame('DEVIATION');
    at(1700);
    frame('DEVIATION');
    at(1800);
    await controller.stop();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.finish).toHaveBeenCalledWith('server-1', {
      assessedMs: 600,
      unknownMs: 200,
      deviationCount: 1,
    });
    expect(controller.getSnapshot()).toMatchObject({
      activity: 'stopped',
      synchronization: 'finished',
      pausedMs: 1000,
    });
    at(2000);
    await controller.start();
    expect(controller.getSnapshot().summary?.sessionId).toBe('server-2');
    expect(controller.getSnapshot().counters).toEqual({
      assessedMs: 0,
      unknownMs: 0,
      deviationCount: 0,
    });
  });

  it('accounts for missing and stale results as unknown and counts deviation episodes', async () => {
    const { api, controller, at, frame } = setup();
    await controller.start();
    at(100);
    frame('DEVIATION');
    at(200);
    frame('DEVIATION');
    at(400);
    frame('NO_DATA');
    at(600);
    frame('DEVIATION');
    at(800);
    frame('WITHIN_REFERENCE');
    at(3000);
    controller.tick();
    at(3100);
    frame('DEVIATION');
    at(3200);
    await controller.stop();
    expect(api.finish).toHaveBeenCalledWith('server-1', {
      assessedMs: 1600,
      unknownMs: 1600,
      deviationCount: 3,
    });
  });

  it('excludes a paused session even when stopped without resuming', async () => {
    const { controller, api, at } = setup();
    await controller.start();
    at(200);
    controller.pause();
    at(5000);
    await controller.stop();
    expect(api.finish).toHaveBeenCalledWith('server-1', {
      assessedMs: 0,
      unknownMs: 200,
      deviationCount: 0,
    });
    expect(controller.getSnapshot().pausedMs).toBe(4800);
  });

  it('finishes a late create after Stop without overwriting the newer session', async () => {
    const { controller, api, at } = setup();
    const late = deferred<SessionSummary>();
    api.create.mockImplementationOnce(() => late.promise);
    const creating = controller.start();
    await Promise.resolve();
    at(120);
    const stopping = controller.stop();
    at(200);
    await controller.start();
    const secondId = controller.getSnapshot().summary?.sessionId;
    late.resolve(summary(api.create.mock.calls[0][0], 'late-1'));
    await Promise.all([creating, stopping]);
    expect(api.finish).toHaveBeenCalledWith('late-1', {
      assessedMs: 0,
      unknownMs: 120,
      deviationCount: 0,
    });
    expect(controller.getSnapshot().summary?.sessionId).toBe(secondId);
    expect(controller.getSnapshot()).toMatchObject({ activity: 'running', pendingCount: 0 });
  });

  it('retries create with the same key and finishes a session stopped while offline', async () => {
    const { api, controller, at } = setup();
    api.create.mockRejectedValueOnce(new Error('Offline'));
    await controller.start();
    expect(controller.getSnapshot()).toMatchObject({
      activity: 'running',
      synchronization: 'error',
      errors: ['Offline'],
    });
    // Stop must complete locally even if the second request also fails.
    api.create.mockRejectedValueOnce(new Error('Still offline'));
    at(500);
    await controller.stop();
    expect(controller.getSnapshot()).toMatchObject({ activity: 'stopped', pendingCount: 1 });
    await controller.retry();
    expect(api.create.mock.calls.map(([request]) => request.clientRequestId)).toEqual([
      '1',
      '1',
      '1',
    ]);
    expect(api.finish).toHaveBeenCalledWith('server-1', {
      assessedMs: 0,
      unknownMs: 500,
      deviationCount: 0,
    });
    expect(controller.getSnapshot()).toMatchObject({
      synchronization: 'finished',
      pendingCount: 0,
      errors: [],
    });
  });

  it('retries the exact finish payload and retains errors from an older session', async () => {
    const { controller, api, at } = setup();
    await controller.start();
    api.finish.mockRejectedValueOnce(new Error('Response lost'));
    at(500);
    await controller.stop();
    const firstPayload = api.finish.mock.calls[0][1];
    at(1000);
    await controller.start();
    expect(controller.getSnapshot().errors).toEqual(['Response lost']);
    at(2000);
    await controller.retry();
    expect(api.finish.mock.calls[1][1]).toEqual(firstPayload);
    expect(controller.getSnapshot()).toMatchObject({
      activity: 'running',
      errors: [],
      pendingCount: 0,
    });
    expect(controller.getSnapshot().summary?.sessionId).toBe('server-2');
  });

  it('invalidates measurements on recalibration and ignores invalid or duplicate frames', async () => {
    const { controller, at, frame } = setup();
    await controller.start();
    at(100);
    frame('DEVIATION');
    at(200);
    controller.clearAssessment();
    at(250);
    frame('WITHIN_REFERENCE', 100);
    frame('DEVIATION', NaN);
    frame('DEVIATION', 1000);
    at(400);
    controller.tick();
    expect(controller.getSnapshot().counters).toEqual({
      assessedMs: 100,
      unknownMs: 300,
      deviationCount: 1,
    });
    frame('WITHIN_REFERENCE');
    frame('DEVIATION');
    expect(controller.getSnapshot().counters.deviationCount).toBe(1);
  });
});
