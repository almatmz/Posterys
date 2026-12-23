import { useSessionState } from '../features/session/SessionProvider';
import { ResultsTabs } from './ResultsPage';

function duration(ms: number) {
  return `${Math.floor(ms / 60_000)} min ${Math.floor(ms / 1000) % 60} s`;
}
export function HistoryPage({ desktop }: { desktop: boolean }) {
  const session = useSessionState();
  const hasSession = session.activity !== 'idle';
  return (
    <section className="history-page">
      <h1 className="sr-only">Session results</h1>
      <ResultsTabs history />
      <div className="history-layout">
        <div className="history-main">
          <section className="card">
            <h2 className="eyebrow">Latest session · valid assessed time</h2>
            <p className="session-duration">
              {hasSession ? duration(session.counters.assessedMs) : 'No session yet'}
            </p>
            <div className="time-bar" aria-hidden="true">
              <span
                style={{ width: hasSession && session.counters.assessedMs > 0 ? '100%' : '0%' }}
              />
            </div>
            <p className="field-help">
              A within-reference / deviation time breakdown is not available yet.
            </p>
            <dl className="measurement-list">
              <div>
                <dt>Unknown (not in the bar)</dt>
                <dd>{hasSession ? duration(session.counters.unknownMs) : '—'}</dd>
              </div>
              <div>
                <dt>Paused (excluded)</dt>
                <dd>{hasSession ? duration(session.pausedMs) : '—'}</dd>
              </div>
              <div>
                <dt>Deviation episodes</dt>
                <dd>{hasSession ? session.counters.deviationCount : '—'}</dd>
              </div>
            </dl>
          </section>
          <section className="card">
            <h2 className="eyebrow">Saved sessions</h2>
            <p>No saved history is available yet.</p>
            <p className="field-help">
              The current session summary lives in memory. Reloading the app or restarting the API
              does not provide durable history.
            </p>
            {session.summary && (
              <div className="latest-session">
                <strong>Latest session · Seated</strong>
                <p>{new Date(session.summary.startedAt).toLocaleString('en-GB')}</p>
                <p>
                  {session.summary.endedAt ? 'Finished' : 'In progress'} ·{' '}
                  {session.summary.sessionId}
                </p>
              </div>
            )}
            <a className="text-link" href="#camera">
              Open Monitor
            </a>
          </section>
        </div>
        <aside className="history-sidebar">
          <section className="card">
            <h2 className="eyebrow">Desktop reminders</h2>
            <h3>No notifications yet</h3>
            <p>
              {desktop
                ? 'Native posture reminders are not connected yet.'
                : 'Native reminders will be available in the Desktop app when implemented.'}
            </p>
            <div className="button-row">
              <button className="button secondary" disabled>
                Snooze
              </button>
              <a className="button secondary" href="#settings">
                Settings
              </a>
            </div>
          </section>
          <button className="button primary wide" disabled>
            Export assessment PDF
          </button>
          <p className="notice privacy-notice">
            Only valid observations count as assessed time. Unknown and paused time are shown
            separately.
          </p>
        </aside>
      </div>
    </section>
  );
}
