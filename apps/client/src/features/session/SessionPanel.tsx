import { useSessionController, useSessionState } from './SessionProvider';

export function SessionPanel() {
  const controller = useSessionController();
  const session = useSessionState();
  const status =
    session.synchronization === 'error'
      ? session.activity === 'stopped'
        ? 'Stopped locally · summary not saved'
        : 'Local session · API unavailable'
      : session.synchronization === 'creating'
        ? 'Creating session'
        : session.synchronization === 'finishing'
          ? 'Saving summary'
          : session.synchronization === 'finished'
            ? 'Session finished'
            : session.activity === 'paused'
              ? 'Session paused'
              : session.activity === 'running'
                ? 'Session active'
                : 'No session started';
  return (
    <section className="card session-card" aria-label="Assessment session">
      <div className="session-heading">
        <h2 data-testid="session-status" role="status">
          {status}
        </h2>
        <span className="session-id" data-testid="session-id">
          {session.summary?.sessionId ?? 'Not assigned'}
        </span>
      </div>
      <dl className="session-counters">
        <div>
          <dt>Assessed</dt>
          <dd>{(session.counters.assessedMs / 1000).toFixed(1)} s</dd>
        </div>
        <div>
          <dt>Unknown</dt>
          <dd>{(session.counters.unknownMs / 1000).toFixed(1)} s</dd>
        </div>
        <div>
          <dt>Paused (excluded)</dt>
          <dd>{(session.pausedMs / 1000).toFixed(1)} s</dd>
        </div>
        <div>
          <dt>Deviation episodes</dt>
          <dd>{session.counters.deviationCount}</dd>
        </div>
      </dl>
      {session.pendingCount > 0 && (
        <p className="field-help">Pending summaries: {session.pendingCount}</p>
      )}
      {session.errors.length > 0 && (
        <div className="session-error" role="alert">
          <p>{session.errors.join(' ')}</p>
          <button className="button secondary small" onClick={() => void controller.retry()}>
            Retry synchronization
          </button>
        </div>
      )}
      <p className="field-help">
        Only summary counters are sent to the local API. Sessions are kept in memory until it
        restarts.
      </p>
    </section>
  );
}
