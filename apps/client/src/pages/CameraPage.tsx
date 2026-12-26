import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AssessmentResult, FrameQualityAssessment } from '../../../../contracts/types';
import { useCamera } from '../features/camera/useCamera';
import { CameraPreview } from '../features/camera/CameraPreview';
import { CameraSelector } from '../features/camera/CameraSelector';
import { PoseOverlay } from '../features/pose/PoseOverlay';
import { usePose } from '../features/pose/usePose';
import { useAssessment } from '../features/assessment/useAssessment';
import { compareMeasurements } from '../features/assessment/measurement-comparison';
import { useSessionController, useSessionState } from '../features/session/SessionProvider';
import { useSensitivitySync } from '../features/session/useSensitivitySync';
import { thresholdsFor, type Sensitivity } from '../features/assessment/smoothing';
import { SessionPanel } from '../features/session/SessionPanel';
import { evaluateFrameQuality } from '../features/quality/frame-quality';
import { QualityPanel } from '../features/quality/QualityPanel';

function feedback(result: AssessmentResult | null, quality: FrameQualityAssessment | null) {
  if (result?.state === 'WITHIN_REFERENCE') return 'Within the reference range';
  if (quality && !quality.suitableForAssessment && quality.warnings[0]) {
    return `${quality.warnings[0].message} ${quality.warnings[0].recoveryHint}`;
  }
  switch (result?.reasons[0]) {
    case 'SHOULDER_ANGLE_EXCEEDED':
      return 'Your shoulder angle changed from your reference.';
    case 'HEAD_HORIZONTAL_OFFSET_EXCEEDED':
      return 'Your head shifted sideways from your reference.';
    case 'HEAD_VERTICAL_GAP_EXCEEDED':
      return 'Your head-to-shoulder position changed from your reference.';
    case 'POSE_NOT_DETECTED':
      return 'Keep your face and both shoulders in view.';
    case 'REQUIRED_MEASUREMENTS_MISSING':
      return 'Improve lighting and keep your face and both shoulders visible.';
    default:
      return 'Calibrate your starting position to begin comparison.';
  }
}

export function CameraPage() {
  const camera = useCamera();
  const session = useSessionController();
  const sessionState = useSessionState();
  const [sensitivity, setSensitivity] = useState<Sensitivity>('normal');
  const settingsSync = useSensitivitySync(
    sessionState.activity === 'running' || sessionState.activity === 'paused'
      ? (sessionState.summary?.sessionId ?? null)
      : null,
    sensitivity,
  );
  const [source, setSource] = useState<'camera' | 'sample'>('camera');
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [sampleVersion, setSampleVersion] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const onPlaybackError = useCallback(
    (message: string) => {
      setPlaybackError(message);
      camera.service.stop();
    },
    [camera.service],
  );
  const mode =
    source === 'sample'
      ? 'sample'
      : camera.status === 'streaming' && !camera.interrupted && !playbackError
        ? 'camera'
        : 'idle';
  const pose = usePose(source === 'sample' ? image : video, mode, 'front');
  const frameQuality = useMemo(
    () =>
      pose.frame && pose.phase === 'running' && (mode === 'camera' || mode === 'sample')
        ? evaluateFrameQuality(pose.frame, {
            mode: 'seated',
            lighting: pose.lighting,
          })
        : null,
    [mode, pose.frame, pose.lighting, pose.phase],
  );
  const assessment = useAssessment(
    mode === 'camera' && pose.phase === 'running' ? pose.frame : null,
    sensitivity,
    mode === 'camera' && pose.phase === 'running' ? frameQuality : null,
  );
  const { resetCalibration } = assessment;
  useEffect(() => {
    let previousEvent: ReturnType<typeof camera.service.getSnapshot>['lastEvent'] = null;
    const synchronize = () => {
      const { status, lastEvent } = camera.service.getSnapshot();
      // Device-list and interruption updates must not create/resume API sessions.
      if (lastEvent === previousEvent) return;
      previousEvent = lastEvent;
      if (status === 'streaming') {
        const activity = session.getSnapshot().activity;
        if (activity !== 'running' && activity !== 'paused') resetCalibration();
        void session.start();
      } else if (status === 'paused') session.pause();
      else if (status === 'idle' || status === 'error') {
        void session.stop();
        resetCalibration();
      }
    };
    const unsubscribe = camera.service.subscribe(synchronize);
    synchronize();
    return () => {
      unsubscribe();
      void session.stop();
    };
  }, [camera.service, session, resetCalibration]);
  useEffect(() => {
    session.observe(assessment.result);
  }, [session, assessment.result]);
  useEffect(() => {
    setCapturedAt(assessment.reference ? new Date().toISOString() : null);
  }, [assessment.reference]);
  const active = camera.status === 'streaming' || camera.status === 'paused';
  const hasMedia = active || source === 'sample';
  const canCalibrate = mode === 'camera' && pose.phase === 'running' && !!pose.frame;
  const error = camera.error?.message || playbackError || pose.error;
  const currentResult =
    mode === 'camera' && pose.phase === 'running' && pose.frame ? assessment.result : null;
  const measurements = compareMeasurements(
    currentResult,
    assessment.reference,
    thresholdsFor(sensitivity),
  );
  const poseStatus =
    camera.status === 'paused'
      ? 'Paused'
      : camera.interrupted
        ? 'Camera interrupted'
        : pose.phase === 'loading'
          ? 'Loading pose model'
          : pose.phase === 'error'
            ? 'Pose unavailable'
            : pose.frame?.status === 'detected'
              ? 'Pose detected'
              : pose.phase === 'running'
                ? 'NO DATA'
                : camera.status === 'requesting'
                  ? 'Waiting for permission'
                  : camera.status === 'streaming'
                    ? 'Camera active'
                    : 'Camera off';
  const headline = error
    ? 'UNAVAILABLE'
    : camera.status === 'paused'
      ? 'PAUSED'
      : camera.interrupted
        ? 'CAMERA INTERRUPTED'
        : source === 'sample'
          ? 'SAMPLE PREVIEW'
          : camera.status === 'requesting'
            ? 'ALLOW CAMERA ACCESS'
            : !active
              ? 'CAMERA OFF'
              : assessment.isCalibrating
                ? 'CALIBRATING'
                : currentResult?.state === 'WITHIN_REFERENCE'
                  ? 'GOOD POSTURE'
                  : currentResult?.state === 'DEVIATION'
                    ? 'POSTURE CHANGED'
                    : assessment.reference
                      ? 'NO DATA'
                      : 'REFERENCE NEEDED';
  const tone =
    headline === 'GOOD POSTURE' ? 'good' : headline === 'POSTURE CHANGED' ? 'deviation' : 'neutral';
  const explanation =
    camera.status === 'paused'
      ? 'Resume to continue with the same reference.'
      : camera.interrupted
        ? 'Waiting for camera input. Stop or restart if the interruption continues.'
        : source === 'sample'
          ? 'Landmark preview only. Start the camera to calibrate.'
          : !active
            ? 'Start your camera when you are ready.'
            : pose.phase === 'loading'
              ? 'Preparing local pose detection…'
              : assessment.isCalibrating
                ? frameQuality && !frameQuality.suitableForAssessment && frameQuality.warnings[0]
                  ? `Waiting for a suitable view: ${frameQuality.warnings[0].recoveryHint}`
                  : 'Hold still with your face and shoulders visible.'
                : feedback(currentResult, frameQuality);
  function start() {
    setSource('camera');
    setPlaybackError(null);
    void camera.service.start();
  }
  function stop() {
    camera.service.stop();
    setSource('camera');
    setPlaybackError(null);
  }
  function sample() {
    camera.service.stop();
    setPlaybackError(null);
    setSource('sample');
    setSampleVersion((n) => n + 1);
  }
  function restart() {
    stop();
    start();
  }

  return (
    <section className="monitor-page">
      <h1 className="sr-only">Monitor</h1>
      <div className="camera-layout">
        <section className="camera-panel" aria-label="Camera workspace">
          <div className="preview-stage">
            <CameraPreview
              stream={camera.stream}
              video={video}
              onVideo={setVideo}
              onError={onPlaybackError}
              hidden={!active || source === 'sample'}
            />
            {source === 'sample' && (
              <img
                key={sampleVersion}
                ref={setImage}
                className="camera-media"
                src={`${import.meta.env.BASE_URL}samples/reference_pose.webp`}
                alt="Seated person facing the camera for the pose-detection demo"
                onError={() =>
                  setPlaybackError(
                    'The demo image could not be loaded. Reload the application and try again.',
                  )
                }
              />
            )}
            <PoseOverlay frame={pose.frame} mirrored={source === 'camera'} />
            {!hasMedia && (
              <div className="preview-empty">
                <svg viewBox="0 0 600 650" className="posture-placeholder" aria-hidden="true">
                  <circle cx="300" cy="220" r="65" />
                  <path d="M135 650v-90c0-170 40-220 165-220s165 50 165 220v90" />
                  <circle className="placeholder-point" cx="300" cy="220" r="8" />
                  <path className="placeholder-line" d="M190 390h220" />
                  <circle className="placeholder-point" cx="190" cy="390" r="8" />
                  <circle className="placeholder-point" cx="410" cy="390" r="8" />
                </svg>
                <p>Start your camera to begin</p>
              </div>
            )}
            <span className={`stage-label ${tone}`}>{headline}</span>
            {camera.status === 'paused' && (
              <div className="pause-overlay">
                <strong>Camera paused</strong>
                <span>Resume to continue, or Stop to release the device.</span>
              </div>
            )}
            <p className="stage-privacy">
              {camera.status === 'paused'
                ? 'Camera paused · reference kept on this device'
                : active
                  ? 'Camera active · video stays on this device'
                  : source === 'sample'
                    ? 'Demo image · camera off, processed locally'
                    : 'Camera off · start when ready'}
            </p>
          </div>
          <div className="camera-toolbar">
            <CameraSelector camera={camera} />
            <div className="monitor-controls" aria-label="Camera controls">
              <button
                className="button primary"
                onClick={start}
                disabled={camera.status === 'requesting' || camera.status === 'streaming'}
              >
                {camera.status === 'paused'
                  ? 'Resume camera'
                  : camera.status === 'requesting'
                    ? 'Requesting access…'
                    : 'Start camera'}
              </button>
              {camera.status !== 'paused' && (
                <button
                  className="button secondary"
                  onClick={() => camera.service.pause()}
                  disabled={camera.status !== 'streaming'}
                >
                  Pause
                </button>
              )}
              <button
                className="button danger"
                onClick={stop}
                disabled={!hasMedia && camera.status !== 'requesting' && !error}
              >
                Stop
              </button>
            </div>
          </div>
          <div className="preview-meta">
            <span data-testid="pose-status" role="status">
              {poseStatus}
            </span>
            <span>
              <span data-testid="landmark-count">{pose.frame?.landmarks.length ?? '—'}</span>{' '}
              landmarks
              {pose.frame
                ? ` · ${pose.frame.imageSize.width} × ${pose.frame.imageSize.height}`
                : ''}
            </span>
            <button className="text-button" type="button" onClick={sample}>
              Try sample image
            </button>
          </div>
          {error && (
            <div className="notice error-message" role="alert">
              <strong>Camera or pose processing needs attention.</strong>
              <p>{error}</p>
              <button
                className="button secondary small"
                onClick={source === 'sample' ? sample : restart}
              >
                {source === 'sample' ? 'Retry sample' : 'Retry camera'}
              </button>
            </div>
          )}
          {camera.interrupted && !error && (
            <div className="notice quality-notice" role="status">
              Camera input was interrupted. Waiting for it to return.{' '}
              <button className="text-button" onClick={restart}>
                Restart camera
              </button>
            </div>
          )}
          {!error && !camera.interrupted && frameQuality && <QualityPanel quality={frameQuality} />}
        </section>
        <aside className="camera-sidebar">
          <section className={`card status-card ${tone}`} aria-label="Posture assessment">
            <h2 className="eyebrow">Status</h2>
            <p className="status-title" aria-live="polite" data-testid="assessment-state">
              {headline}
            </p>
            <p>{explanation}</p>
          </section>
          <section className="card">
            <h2 className="eyebrow">Measurements vs reference</h2>
            <dl className="measurement-list">
              {measurements.map((item) => (
                <div key={item.key}>
                  <dt>{item.label}</dt>
                  <dd data-testid={`measurement-${item.key}`}>
                    {item.delta === null
                      ? '—'
                      : `${item.delta > 0 ? '+' : ''}${item.delta.toFixed(item.unit ? 1 : 2)}${item.unit}`}{' '}
                    <span className="measurement-limit">
                      (limit {item.limit}
                      {item.unit})
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="field-help">Head offsets use shoulder widths. Limits are experimental.</p>
          </section>
          <section className="card" aria-label="Assessment settings">
            <h2 className="eyebrow">Assessment settings</h2>
            <label>
              Sensitivity{' '}
              <select
                value={sensitivity}
                onChange={(event) => setSensitivity(event.target.value as Sensitivity)}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <p className="field-help">
              Higher sensitivity uses smaller experimental change thresholds. Feedback is relative
              to your reference.
            </p>
            {settingsSync.error && (
              <p role="alert">
                {settingsSync.error}{' '}
                <button className="text-button" onClick={settingsSync.retry}>
                  Retry
                </button>
              </p>
            )}
          </section>
          <section className="card reference-card">
            <div className="reference-heading">
              <div>
                <h2 className="eyebrow">Reference</h2>
                <p className="field-help">
                  {capturedAt
                    ? `Captured ${new Date(capturedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Not calibrated'}
                </p>
              </div>
              <button
                className="button secondary"
                disabled={!canCalibrate && !assessment.isCalibrating}
                onClick={() => {
                  session.clearAssessment();
                  if (assessment.isCalibrating) assessment.resetCalibration();
                  else assessment.startCalibration();
                }}
              >
                {assessment.isCalibrating
                  ? 'Cancel calibration'
                  : assessment.reference
                    ? 'Renew reference'
                    : 'Calibrate'}
              </button>
            </div>
            <p className="field-help" role="status">
              {assessment.calibration.status === 'collecting'
                ? `Calibrating: ${assessment.calibration.validSamples} / ${assessment.calibrationConfig.minimumSamples} stable frames, ${(assessment.calibration.elapsedMs / 1000).toFixed(1)} / ${assessment.calibrationConfig.minimumDurationMs / 1000} sec.`
                : assessment.calibration.status === 'ready'
                  ? `Reference ready (${assessment.calibration.validSamples} frames).`
                  : 'Start the camera, then hold your position for 3 seconds.'}
            </p>
            <details className="help-details">
              <summary>About calibration</summary>
              <p>
                Keep your face and shoulders visible. GOOD POSTURE means within your chosen
                reference range; it does not establish that the reference is healthy.
              </p>
            </details>
          </section>
        </aside>
      </div>
      <SessionPanel />
      <details className="diagnostics">
        <summary>Integration details</summary>
        <p>
          PoseFrame v0.1.0-draft · coordinates use the original unmirrored image. Live frames are
          not sent to the API.
        </p>
        <pre>
          {JSON.stringify(
            {
              cameraEvent: camera.lastEvent,
              pose: pose.frame
                ? {
                    timestampMs: pose.frame.timestampMs,
                    imageSize: pose.frame.imageSize,
                    landmarkCount: pose.frame.landmarks.length,
                    pipeline: pose.frame.pipeline,
                  }
                : null,
              frameQuality: frameQuality
                ? {
                    status: frameQuality.status,
                    suitableForAssessment: frameQuality.suitableForAssessment,
                    reasons: frameQuality.reasons,
                    checks: frameQuality.checks,
                    metrics: frameQuality.metrics,
                  }
                : null,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </section>
  );
}
