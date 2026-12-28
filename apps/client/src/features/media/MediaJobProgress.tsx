import { useMediaAssessment } from './MediaAssessmentProvider';

const labels = {
  idle: 'Ready to submit',
  preparing: 'Preparing media',
  uploading: 'Uploading media',
  queued: 'Queued',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function MediaJobProgress() {
  const media = useMediaAssessment();
  const state = media.jobState;
  if (state.phase === 'idle') return null;
  const percent = state.totalBytes
    ? Math.min(100, Math.floor((100 * state.uploadedBytes) / state.totalBytes))
    : null;
  return (
    <section className="card job-progress" aria-label="Assessment job">
      <h2 className="eyebrow">Assessment job</h2>
      <p role="status" aria-live="polite">
        <strong>{labels[state.phase]}</strong>
      </p>
      {state.phase !== 'preparing' && state.sampleTotal > 0 && (
        <p className="field-help">
          {state.sampledFrames} of {state.sampleTotal} frames prepared locally
        </p>
      )}
      {state.phase === 'preparing' && media.isVideo && (
        <>
          <progress
            aria-label="Video preparation progress"
            max={state.sampleTotal || 1}
            value={state.sampleTotal ? state.sampledFrames : undefined}
          />
          <p className="field-help">
            {state.sampleTotal
              ? `${state.sampledFrames} of ${state.sampleTotal} frames prepared locally`
              : 'Opening video locally…'}
          </p>
        </>
      )}
      {state.phase === 'uploading' && (
        <>
          <progress aria-label="File upload progress" max={100} value={percent ?? undefined} />
          <p className="field-help">
            {percent === null
              ? 'Sending file…'
              : `${percent}% transferred${percent === 100 ? ' · waiting for server acceptance' : ''}`}
          </p>
        </>
      )}
      {(state.phase === 'queued' || state.phase === 'processing') && state.job && (
        <>
          <progress
            aria-label="Frame processing progress"
            max={state.job.totalFrames}
            value={state.job.processedFrames}
          />
          <p className="field-help">
            {state.job.processedFrames} of {state.job.totalFrames} frames processed
          </p>
        </>
      )}
      {state.cancellation && (
        <p className="field-help" role="status">
          {state.cancellation}
        </p>
      )}
      {media.submitting && (
        <button className="button secondary" type="button" onClick={media.cancelJob}>
          Cancel upload / processing
        </button>
      )}
      {state.phase === 'failed' && (
        <button
          className="button secondary"
          type="button"
          disabled={!media.consent || !!media.inputError}
          onClick={() => {
            void media.retryJob().then((complete) => {
              if (complete) window.location.hash = '#results';
            });
          }}
        >
          Retry assessment
        </button>
      )}
      {state.job && <p className="field-help job-id">Job: {state.job.jobId}</p>}
    </section>
  );
}
