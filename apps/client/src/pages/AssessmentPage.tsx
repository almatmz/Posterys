import { useRef, useState, type FormEvent } from 'react';
import type { View } from '../../../../contracts/types';
import { useMediaAssessment } from '../features/media/MediaAssessmentProvider';
import { ImagePreview } from '../features/media/ImagePreview';
import { MediaJobProgress } from '../features/media/MediaJobProgress';
import { VideoPreview } from '../features/media/VideoPreview';

export function AssessmentPage() {
  const media = useMediaAssessment();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    void media.submit().then((complete) => {
      if (complete) window.location.hash = '#results';
    });
  }
  return (
    <section className="photo-page" aria-label="Photo assessment">
      <h1 className="sr-only">Photo and video assessment</h1>
      <form className="upload-layout" onSubmit={submit}>
        <div className="upload-main">
          <div
            className={`drop-zone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 1) {
                media.chooseFile(null);
                media.setInputError('Choose one file at a time.');
              } else media.chooseFile(e.dataTransfer.files[0] ?? null);
            }}
          >
            {media.previewUrl ? (
              media.isVideo ? (
                <VideoPreview />
              ) : (
                <ImagePreview />
              )
            ) : (
              <div className="drop-empty">
                <svg className="upload-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <rect x="5" y="8" width="38" height="32" rx="5" />
                  <circle cx="16" cy="18" r="3" />
                  <path d="m7 34 11-11 8 8 6-6 9 10" />
                </svg>
                <h2>
                  {media.processingMode === 'job'
                    ? 'Drop a photo or short MP4 video'
                    : 'Drop a full-body photo'}
                </h2>
                <p>JPEG or PNG · up to 10 MiB · 25 megapixels</p>
                <p className="field-help">
                  {media.processingMode === 'job'
                    ? 'MP4 · up to 100 MiB · 60 seconds · sampled locally'
                    : 'For MP4 video, select Assessment job.'}
                </p>
              </div>
            )}
            <div className="upload-actions">
              <input
                ref={input}
                id="assessment-file"
                className="sr-only"
                type="file"
                accept={
                  media.processingMode === 'job'
                    ? '.jpg,.jpeg,.png,.mp4,image/jpeg,image/png,video/mp4'
                    : '.jpg,.jpeg,.png,image/jpeg,image/png'
                }
                aria-label={
                  media.processingMode === 'job'
                    ? 'Choose a JPEG or PNG image, or an MP4 video'
                    : 'Choose a JPEG or PNG image'
                }
                onChange={(e) => {
                  media.chooseFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <button
                className="button primary"
                type="button"
                onClick={() => input.current?.click()}
              >
                {media.file ? 'Change file' : 'Choose file'}
              </button>
              <a className="button secondary" href="#camera">
                Use live camera
              </a>
            </div>
            {media.file && (
              <p className="file-summary">
                Selected: {media.file.name} · {(media.file.size / (1024 * 1024)).toFixed(1)} MB
              </p>
            )}
          </div>
          <section className="card view-card">
            <h2 className="eyebrow">View</h2>
            <label className="sr-only" htmlFor="assessment-view">
              Image view
            </label>
            <select
              id="assessment-view"
              value={media.view}
              onChange={(e) => media.setView(e.target.value as View)}
            >
              <option value="front">Front</option>
              <option value="side">Side</option>
            </select>
            <span className="field-help">
              {media.processingMode === 'job'
                ? 'Choose the view shown throughout the image or video.'
                : 'Posture measurements are not available yet.'}
            </span>
          </section>
          {media.inputError && (
            <p className="notice error-message" role="alert">
              {media.inputError}
            </p>
          )}
        </div>
        <aside className="upload-sidebar">
          <section className="card">
            <label htmlFor="processing-mode" className="eyebrow">
              Processing
            </label>
            <select
              id="processing-mode"
              value={media.processingMode}
              onChange={(event) => media.setProcessingMode(event.target.value as 'quality' | 'job')}
            >
              <option value="quality">Quick image quality check</option>
              <option value="job">Assessment job</option>
            </select>
            <p className="field-help">
              {media.processingMode === 'job'
                ? 'Assess an image or sampled MP4 frames. Requires a connected assessment service.'
                : 'Checks image quality only. Posture measurements are not included.'}
            </p>
          </section>
          <section className="card">
            <h2 className="eyebrow">Framing checklist</h2>
            <dl className="measurement-list">
              <div>
                <dt>Whole body in frame</dt>
                <dd>Recommended</dd>
              </div>
              <div>
                <dt>Distance about 2–3 m</dt>
                <dd>Guidance</dd>
              </div>
              <div>
                <dt>Even light, plain background</dt>
                <dd>Recommended</dd>
              </div>
            </dl>
            <p className="field-help">Framing guidance, not an automatic quality check.</p>
          </section>
          <p className="notice privacy-notice">
            <strong>Preview stays on this device.</strong>{' '}
            {media.isVideo
              ? 'Only sampled JPEG frames and metadata are uploaded after consent and submission. Original video and audio are not sent.'
              : 'The selected image is uploaded only after you consent and submit.'}
          </p>
          <section className="card">
            <label className="toggle-row disabled-control">
              <input type="checkbox" disabled />
              <span>Save measurements to history</span>
            </label>
            <p className="field-help">Not available yet.</p>
          </section>
          <section className="card consent-card">
            <label className="consent-row">
              <input
                type="checkbox"
                checked={media.consent}
                onChange={(e) => media.setConsent(e.target.checked)}
              />
              <span>
                {media.isVideo
                  ? 'I agree to send sampled frames and metadata from this video to the server for processing.'
                  : 'I agree to send this selected image to the server for processing.'}
              </span>
            </label>
            <p className="field-help">
              {media.processingMode === 'job'
                ? 'Results depend on the connected processing service. Missing measurements are shown as unavailable.'
                : 'Checks image quality only. Posture analysis is not connected yet.'}
            </p>
          </section>
          {!(media.processingMode === 'job' && media.jobState.phase === 'failed') && (
            <button
              className="button primary wide"
              type="submit"
              disabled={!media.file || !media.consent || media.submitting || !!media.inputError}
            >
              {media.processingMode === 'job'
                ? media.submitting
                  ? 'Assessment in progress…'
                  : 'Start assessment'
                : media.submitting
                  ? 'Checking image…'
                  : 'Analyze image'}
            </button>
          )}
          {media.processingMode === 'job' && <MediaJobProgress />}
          {media.error && (
            <p className="notice error-message" role="alert">
              {media.error}
            </p>
          )}
          {(media.result || media.jobResult) && (
            <a className="button secondary wide" href="#results">
              View results
            </a>
          )}
        </aside>
      </form>
    </section>
  );
}
