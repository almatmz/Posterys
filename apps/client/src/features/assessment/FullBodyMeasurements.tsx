import { useEffect, useRef, useState } from 'react';
import { validateFullBodyResult } from './full-body-api';
import type { PoseFrame } from '../../../../../contracts/types';
import type { FrameQualityAssessment } from '../../../../../contracts/types';
import { analyzeFullBody, type FullBodyKey } from './full-body';

const labels: Record<FullBodyKey, string> = {
  shoulderTilt: 'Shoulder line tilt',
  pelvicTilt: 'Pelvic line tilt',
  torsoLean: 'Torso lean',
  leftElbow: 'Left elbow angle',
  rightElbow: 'Right elbow angle',
  leftKnee: 'Left knee angle',
  rightKnee: 'Right knee angle',
  leftFootPitch: 'Left foot image angle',
  rightFootPitch: 'Right foot image angle',
};
const reasons: Record<string, string> = {
  POSE_OR_IMAGE_UNAVAILABLE: 'No valid pose or image',
  FRONT_VIEW_REQUIRED: 'Front view required',
  SIDE_VIEW_REQUIRED: 'Side view required',
  LANDMARKS_UNAVAILABLE: 'Required points are not clearly visible',
  DEGENERATE_GEOMETRY: 'Points are too close to measure',
};

export function FullBodyMeasurements({
  frame,
  quality,
}: {
  frame: PoseFrame | null;
  quality: FrameQualityAssessment | null;
}) {
  const request = useRef<AbortController | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    request.current?.abort();
    setMessage('');
    return () => request.current?.abort();
  }, [frame]);
  async function validate() {
    if (!frame) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setMessage('Validating…');
    try {
      await validateFullBodyResult(analyzeFullBody(frame), controller.signal);
      if (!controller.signal.aborted) setMessage('Result validated by the API. Nothing was saved.');
    } catch {
      if (!controller.signal.aborted) setMessage('Validation failed. Check the API and try again.');
    }
  }
  if (!frame) return null;
  if (!quality?.suitableForAssessment) {
    return (
      <section className="card">
        <h3>Full-body measurements</h3>
        <p>Measurements unavailable until the frame passes the quality check.</p>
      </section>
    );
  }
  const result = analyzeFullBody(frame);
  return (
    <section className="card" aria-label="Full-body measurements">
      <h3>Full-body measurements</h3>
      <dl className="measurement-list">
        {result.measurements.map((m) => (
          <div key={m.key}>
            <dt>{labels[m.key]}</dt>
            <dd>
              {m.available && m.value !== null
                ? `${m.value.toFixed(1)}°`
                : (reasons[m.reason ?? ''] ?? 'Unavailable')}
            </dd>
          </div>
        ))}
      </dl>
      <button
        className="button secondary"
        type="button"
        disabled={result.status === 'NO_DATA'}
        onClick={validate}
      >
        Validate measurements with API
      </button>
      <p className="field-help">This sends only the derived measurements to the configured API.</p>
      <p role="status">{message}</p>
      <p className="field-help">
        These are 2D image projections, sensitive to camera angle and visibility. They do not
        measure spinal curvature or provide a medical diagnosis.
      </p>
    </section>
  );
}
