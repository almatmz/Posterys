import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { MediaAssessmentResult, View } from '../../../../contracts/types';
import { PoseOverlay } from '../features/pose/PoseOverlay';
import { usePose } from '../features/pose/usePose';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

function validateFile(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (!['jpg', 'jpeg', 'png'].includes(extension || '')) {
    return 'Choose a JPEG or PNG image. MP4 upload is not available in this initial version.';
  }

  if (file.size === 0) {
    return 'The selected file is empty.';
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return 'The image is larger than 10 MB.';
  }

  return null;
}

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AssessmentPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(null);
  const [view, setView] = useState<View>('front');
  const [consent, setConsent] = useState(false);
  const [inputError, setInputError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<MediaAssessmentResult | null>(null);

  const pose = usePose(imageElement, imageElement ? 'sample' : 'idle', view);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setImageElement(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setImageElement(null);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null;
    setResult(null);
    setRequestError('');
    setConsent(false);

    if (!selected) {
      setFile(null);
      setInputError('');
      return;
    }

    const problem = validateFile(selected);
    if (problem) {
      setFile(null);
      setInputError(problem);
      event.currentTarget.value = '';
      return;
    }

    setInputError('');
    setFile(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError('');
    setResult(null);

    if (!file) {
      setInputError('Choose an image first.');
      return;
    }

    if (!consent) {
      setRequestError('Confirm that you want this image sent to the server.');
      return;
    }

    setSubmitting(true);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('view', view);
      form.append('consent_to_process', 'true');

      const response = await fetch(`${API_BASE}/api/v1/assessments/images`, {
        method: 'POST',
        body: form,
      });

      const body = await response.json();

      if (!response.ok) {
        const message =
          body?.message ||
          body?.detail?.message ||
          'The server could not assess this image.';
        throw new Error(message);
      }

      setResult(body as MediaAssessmentResult);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Could not contact the API.');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleRatio =
    pose.frame?.status === 'detected' && pose.frame.landmarks.length > 0
      ? pose.frame.landmarks.filter((landmark) => landmark.visibility >= 0.6).length /
        pose.frame.landmarks.length
      : null;

  let personMessage = 'Person visibility check is waiting for an image.';
  if (pose.phase === 'loading') personMessage = 'Checking person visibility locally…';
  if (pose.phase === 'error') personMessage = pose.error || 'Local pose check failed.';
  if (pose.frame?.status === 'no_pose') personMessage = 'No person detected in this image.';
  if (pose.frame?.status === 'detected') {
    personMessage = `Person detected. Visible landmark ratio: ${Math.round((visibleRatio ?? 0) * 100)}%.`;
  }

  return (
    <section className="assessment-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PHOTO ASSESSMENT</p>
          <h1>
            Upload an image<span>.</span>
          </h1>
          <p>
            The person-visibility preview runs locally. The image is sent to the API only after
            you consent and submit it.
          </p>
        </div>
      </div>

      <div className="assessment-layout">
        <form className="assessment-card" onSubmit={submit}>
          <label className="field-label" htmlFor="assessment-file">
            Choose a JPEG or PNG image
          </label>
          <input
            id="assessment-file"
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={selectFile}
          />
          <p className="field-help">Maximum size: 10 MB. MP4 is not supported in this slice.</p>

          {inputError && (
            <p className="error-message" role="alert">
              {inputError}
            </p>
          )}

          {file && (
            <p className="file-summary">
              Selected: {file.name} · {formatBytes(file.size)}
            </p>
          )}

          <label className="field-label" htmlFor="assessment-view">
            Image view
          </label>
          <select
            id="assessment-view"
            value={view}
            onChange={(event) => setView(event.target.value as View)}
          >
            <option value="front">Front view</option>
            <option value="side">Side view</option>
          </select>

          {previewUrl && (
            <div className="assessment-preview">
              <img
                key={previewUrl}
                src={previewUrl}
                alt="Selected assessment image"
                onLoad={(event) => setImageElement(event.currentTarget)}
              />
              <PoseOverlay frame={pose.frame} mirrored={false} />
            </div>
          )}

          <p role="status">{personMessage}</p>

          <label className="consent-row">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>I agree to send this selected image to the server for processing.</span>
          </label>

          <button className="button primary" type="submit" disabled={!file || !consent || submitting}>
            {submitting ? 'Checking image…' : 'Submit image'}
          </button>

          {requestError && (
            <p className="error-message" role="alert">
              {requestError}
            </p>
          )}
        </form>

        <section className="assessment-card" aria-live="polite">
          <p className="eyebrow">ASSESSMENT RESULT</p>
          <h2>{result ? 'Initial result' : 'Results will appear here.'}</h2>

          {!result && <p>Posture measurements are not connected in this scaffold.</p>}

          {result && (
            <>
              <p>Analysis state: {result.state}</p>
              <p>Image quality: {result.quality.imageStatus}</p>
              <p>
                Server person-visibility check: {result.quality.personVisibility}
              </p>
              <p>
                Image size: {result.quality.metrics.width} × {result.quality.metrics.height}
              </p>
              <ul>
                {result.quality.reasons.map((reason) => (
                  <li key={reason}>{reason.replaceAll('_', ' ').toLowerCase()}</li>
                ))}
              </ul>
              <p>Posture measurements are unavailable until the assessment model is connected.</p>
            </>
          )}
        </section>
      </div>
    </section>
  );
}