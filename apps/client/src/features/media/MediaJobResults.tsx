import type { MediaJobResult } from '../../../../../contracts/media-jobs';
import { ImagePreview } from './ImagePreview';
import { useMediaAssessment } from './MediaAssessmentProvider';
import { VideoPreview } from './VideoPreview';

export function MediaJobResults({ result }: { result: MediaJobResult }) {
  const media = useMediaAssessment();
  return (
    <div className="results-layout">
      <div className="result-preview">
        {media.isVideo ? <VideoPreview /> : <ImagePreview result />}
        <p className="field-help">{media.file?.name}</p>
      </div>
      <aside className="results-sidebar">
        <section className="card">
          <h2>Assessment completed</h2>
          <p>
            {result.frames.length} frame{result.frames.length === 1 ? '' : 's'} returned by the
            processing service.
          </p>
          <p className="field-help">
            Measurements describe the submitted input. They are not a medical diagnosis.
          </p>
        </section>
        {result.frames.map((frame) => (
          <section
            className="card"
            key={frame.index}
            aria-label={`Frame ${frame.index + 1} result`}
          >
            <h3>Frame {frame.index + 1}</h3>
            <p>Image quality: {frame.quality}</p>
            <p className="field-help">
              {frame.imageSize.width} × {frame.imageSize.height} ·{' '}
              {(frame.timestampMs / 1000).toFixed(2)} s
            </p>
            {frame.measurements.length ? (
              <dl className="measurement-list">
                {frame.measurements.map((measurement) => (
                  <div key={measurement.key}>
                    <dt>{measurement.key}</dt>
                    <dd>
                      {measurement.available
                        ? `${measurement.value} ${measurement.unit}`
                        : 'Unavailable'}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>No posture measurements were returned for this frame.</p>
            )}
            {!!frame.reasons.length && (
              <ul>
                {frame.reasons.map((reason, index) => (
                  <li key={index}>{reason}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <a href="#assessment" className="button secondary">
          Choose another file
        </a>
        <details className="diagnostics">
          <summary>Result details</summary>
          <p>Pipeline: {result.pipelineVersion}</p>
          <p>Job: {result.jobId}</p>
          <p>Assessment ID: {result.assessmentId}</p>
        </details>
      </aside>
    </div>
  );
}
