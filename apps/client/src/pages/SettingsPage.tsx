export function SettingsPage({ desktop }: { desktop: boolean }) {
  return (
    <section className="settings-page">
      <h1 className="sr-only">Settings</h1>
      <div className="settings-layout">
        <section className="card desktop-summary">
          <h2>Posterys</h2>
          <p>
            Background monitoring: <strong>OFF</strong>
          </p>
          <p className="status-title neutral">NOT AVAILABLE YET</p>
          <dl className="measurement-list">
            <div>
              <dt>Check every</dt>
              <dd>Not running</dd>
            </div>
            <div>
              <dt>Reminders</dt>
              <dd>Off</dd>
            </div>
          </dl>
          <div className="button-row">
            <button className="button secondary" disabled>
              Pause
            </button>
            <a className="button primary" href="#camera">
              Open Monitor
            </a>
          </div>
          <p className="field-help">
            {desktop
              ? 'Use Monitor for live feedback. Leaving it stops the camera.'
              : 'Background monitoring is planned for Desktop.'}
          </p>
        </section>
        <section className="card background-settings">
          <h2 className="eyebrow">Background settings</h2>
          <p className="field-help">
            Planned controls. Background capture and reminders are not connected yet.
          </p>
          <fieldset disabled>
            <legend className="sr-only">Planned background monitoring settings</legend>
            <label className="setting-row">
              <span>Sampling interval N</span>
              <span>
                <input aria-label="Sampling interval in seconds" type="number" value={5} readOnly />{' '}
                s
              </span>
            </label>
            <label className="setting-row">
              <span>Remind after deviation T</span>
              <span>
                <input
                  aria-label="Deviation duration in seconds"
                  type="number"
                  value={10}
                  readOnly
                />{' '}
                s
              </span>
            </label>
            <label className="setting-row">
              <span>Repeat no sooner than C</span>
              <span>
                <input aria-label="Repeat interval in seconds" type="number" value={60} readOnly />{' '}
                s
              </span>
            </label>
            <label className="setting-row">
              <span>Reminders</span>
              <input className="setting-toggle" type="checkbox" aria-label="Enable reminders" />
            </label>
            <label className="setting-row">
              <span>Mute</span>
              <input className="setting-toggle" type="checkbox" aria-label="Mute reminders" />
            </label>
          </fieldset>
          <details className="help-details">
            <summary>How live monitoring works</summary>
            <p>
              Pause retains the camera and reference while suspending video and inference. Stop
              releases the camera. These background settings are not active.
            </p>
          </details>
          <a className="text-link settings-summary-link" href="#history">
            View session summary
          </a>
        </section>
      </div>
    </section>
  );
}
