import { useMediaAssessment } from '../features/media/MediaAssessmentProvider';
import { ImagePreview } from '../features/media/ImagePreview';
import { describeQualityReason } from '../features/quality/frame-quality';
import { MediaJobResults } from '../features/media/MediaJobResults';

export function ResultsTabs({ history = false }: { history?: boolean }) {
  return (
    <nav className="results-tabs" aria-label="Result views">
      <a href="#results" aria-current={!history ? 'page' : undefined}>
        Media assessment
      </a>
      <a href="#history" aria-current={history ? 'page' : undefined}>
        Sessions
      </a>
    </nav>
  );
}
export function ResultsPage() {
  const media = useMediaAssessment();
  const result = media.result;
  return (
    <section className="results-page">
      <h1 className="sr-only">Assessment results</h1>
      <ResultsTabs />
      {media.jobResult ? (
        <MediaJobResults result={media.jobResult} />
      ) : !result ? (
        <div className="empty-state card">
          <div className="empty-symbol" aria-hidden="true">
            ◎
          </div>
          <h2>Results will appear here.</h2>
          <p>Choose an image, review consent and submit it to check its quality.</p>
          <a className="button primary" href="#assessment">
            Choose an image
          </a>
        </div>
      ) : (
        <div className="results-layout">
          <div className="result-preview">
            <ImagePreview result />
            <p className="field-help">
              {media.file?.name} · {result.quality.metrics.width} × {result.quality.metrics.height}
            </p>
          </div>
          <aside className="results-sidebar">
            <section className="card">
              <h2 className="eyebrow">Measurements</h2>
              <h3>Initial result</h3>
              <dl className="measurement-list">
                <div>
                  <dt>Shoulder tilt</dt>
                  <dd>Unavailable</dd>
                </div>
                <div>
                  <dt>Head offset / shoulder span</dt>
                  <dd>Unavailable</dd>
                </div>
                <div>
                  <dt>Hip tilt</dt>
                  <dd>Unavailable</dd>
                </div>
                <div>
                  <dt>Knee alignment</dt>
                  <dd>Unavailable</dd>
                </div>
              </dl>
              <p className="field-help">
                Posture measurements are unavailable until the assessment model is connected.
              </p>
            </section>
            <section
              className={`notice ${result.quality.imageStatus === 'USABLE' ? 'privacy-notice' : result.quality.imageStatus === 'UNUSABLE' ? 'quality-blocking-notice' : 'quality-notice'}`}
              aria-label="Image quality"
            >
              <strong>Image quality: {result.quality.imageStatus}</strong>
              <p>Server person-visibility check: {result.quality.personVisibility}</p>
              {result.quality.reasons.length > 0 && (
                <ul className="quality-warning-list">
                  {result.quality.reasons.map((reason) => {
                    const detail = describeQualityReason(reason);
                    return (
                      <li key={reason}>
                        <span className="quality-warning-message">{detail.message}</span>{' '}
                        <span className="quality-warning-hint">{detail.recoveryHint}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <details className="card help-details">
              <summary>About this result</summary>
              <p>
                This result checks image quality. Person visibility and posture have not been
                assessed on the server. It is not a diagnosis or a measure of muscle tension.
              </p>
            </details>
            <div className="result-actions" aria-label="Saved result actions">
              <button className="button primary" disabled title="PDF export is not available yet">
                Export PDF
              </button>
              <button
                className="button secondary"
                disabled
                title="Saved history is not available yet"
              >
                Save
              </button>
              <button
                className="button secondary"
                disabled
                title="Saved history is not available yet"
              >
                Delete
              </button>
            </div>
            <p className="field-help">
              Export and saved history are not available yet. Results stay in memory while open.
            </p>
            <a href="#assessment" className="text-link">
              Choose another image
            </a>
            <details className="diagnostics">
              <summary>Result details</summary>
              <p>Analysis state: {result.state}</p>
              <p>Pipeline: {result.pipelineVersion}</p>
              <p>Assessment ID: {result.assessmentId}</p>
            </details>
          </aside>
        </div>
      )}
    </section>
  );
}
