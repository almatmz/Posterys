import { useCallback, useEffect, useState } from 'react';
import type { AssessmentResult, View } from '../../../../contracts/types';
import { useCamera } from '../features/camera/useCamera';
import { CameraPreview } from '../features/camera/CameraPreview';
import { PoseOverlay } from '../features/pose/PoseOverlay';
import { usePose } from '../features/pose/usePose';
import { useAssessment } from '../features/assessment/useAssessment';
import { useSessionController } from '../features/session/SessionProvider';
import { SessionPanel } from '../features/session/SessionPanel';

function assessmentMessage(source: 'camera' | 'sample', result: AssessmentResult | null): string {
  if (source === 'sample') return 'Start the live camera for posture assessment.';
  if (!result) return 'Calibrate first; then live frames can be compared with your reference.';
  if (result.state === 'WITHIN_REFERENCE') {
    return 'The current measurements are within the initial experimental thresholds.';
  }
  if (result.state === 'DEVIATION') {
    return 'This is an approximate posture signal, not a medical assessment.';
  }

  switch (result.reasons[0]) {
    case 'POSE_NOT_DETECTED':
      return 'Keep your face and both shoulders in view.';
    case 'REQUIRED_MEASUREMENTS_MISSING':
      return 'Improve lighting and keep your face and both shoulders visible.';
    case 'FRONT_VIEW_REQUIRED':
      return 'Select Front view to see the current assessment.';
    default:
      return 'Calibrate first; then live frames can be compared with your reference.';
  }
}

export function CameraPage() {
  const camera = useCamera();
  const session = useSessionController();
  const [source, setSource] = useState<'camera' | 'sample'>('camera');
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [sampleVersion, setSampleVersion] = useState(0);
  const [view, setView] = useState<View>('front');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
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
      : camera.status === 'streaming' && !playbackError
        ? 'camera'
        : 'idle';
  const pose = usePose(source === 'sample' ? image : video, mode, view);
  const assessment = useAssessment(
    mode === 'camera' && pose.phase === 'running' && pose.frame?.view === view ? pose.frame : null,
  );
  const { resetCalibration } = assessment;
  useEffect(() => {
    const synchronizeCamera = () => {
      const { status } = camera.service.getSnapshot();
      if (status === 'streaming') {
        const activity = session.getSnapshot().activity;
        if (activity !== 'running' && activity !== 'paused') resetCalibration();
        void session.start();
      } else if (status === 'paused') {
        session.pause();
      } else if (status === 'idle' || status === 'error') {
        void session.stop();
        resetCalibration();
      }
    };
    const unsubscribe = camera.service.subscribe(synchronizeCamera);
    synchronizeCamera();
    return () => {
      unsubscribe();
      void session.stop();
    };
  }, [camera.service, session, resetCalibration]);
  useEffect(() => {
    session.observe(assessment.result);
  }, [session, assessment.result]);
  const active = camera.status === 'streaming' || camera.status === 'paused';
  const hasMedia = active || source === 'sample';
  const canCalibrate =
    source === 'camera' &&
    camera.status === 'streaming' &&
    pose.phase === 'running' &&
    view === 'front';
  const error = camera.error?.message || playbackError || pose.error;
  const status =
    camera.status === 'paused'
      ? 'Paused'
      : pose.phase === 'loading'
        ? 'Loading pose model'
        : pose.phase === 'error'
          ? 'Pose unavailable'
          : pose.frame?.status === 'detected'
            ? 'Pose detected'
            : pose.frame?.status === 'no_pose'
              ? 'NO DATA'
              : camera.status === 'requesting'
                ? 'Waiting for permission'
                : camera.status === 'streaming'
                  ? 'Camera active'
                  : 'Ready when you are';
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
    setSampleVersion((value) => value + 1);
  }
  return (
    <div className="camera-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR LOCAL WORKSPACE</p>
          <h1>
            Camera lab<span>.</span>
          </h1>
          <p>Find your frame. Explore the landmarks. Keep your video local.</p>
        </div>
        <span className="local-badge">
          <span className="status-dot" /> ON-DEVICE PROCESSING
        </span>
      </div>
      <div className="camera-layout">
        <section className="camera-panel" aria-label="Camera workspace">
          <div className="preview-stage">
            <div className="stage-top">
              <span>{source === 'sample' ? 'SAMPLE IMAGE' : 'LOCAL CAMERA'}</span>
              <span className={active ? 'live-indicator' : ''}>
                {source === 'sample' ? 'STILL' : camera.status.toUpperCase()}
              </span>
            </div>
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
                src={`${import.meta.env.BASE_URL}samples/pose.jpg`}
                alt="MediaPipe sample person for pose detection"
                onError={() =>
                  setPlaybackError(
                    'The sample image is missing. Run npm run setup:assets and reload.',
                  )
                }
              />
            )}
            <PoseOverlay frame={pose.frame} mirrored={source === 'camera'} />
            {!hasMedia && (
              <div className="preview-empty">
                <div className="camera-glyph" aria-hidden="true">
                  <svg viewBox="0 0 48 48" fill="none">
                    <rect
                      x="6"
                      y="13"
                      width="36"
                      height="27"
                      rx="7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path d="M16 13l3-5h10l3 5" stroke="currentColor" strokeWidth="1.5" />
                    <circle cx="24" cy="26" r="8" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </div>
                <h2>Your camera, your space.</h2>
                <p>
                  Start your camera to see a live preview.
                  <br />
                  You choose when it starts and stops.
                </p>
                <span className="empty-detail">No camera? Try the sample image below.</span>
              </div>
            )}
            {camera.status === 'paused' && (
              <div className="pause-overlay">
                <strong>Camera paused</strong>
                <span>Resume to continue, or Stop to release the device.</span>
              </div>
            )}
            <div className="stage-bottom">
              <span>
                <span className="status-dot" /> {status}
              </span>
              <span>
                {pose.frame
                  ? `${pose.frame.imageSize.width} × ${pose.frame.imageSize.height}`
                  : 'VIDEO STAYS ON THIS DEVICE'}
              </span>
            </div>
          </div>
          <div className="camera-toolbar">
            <div className="camera-buttons">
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
                <span aria-hidden="true">↗</span>
              </button>
              <button
                className="button secondary"
                onClick={() => camera.service.pause()}
                disabled={camera.status !== 'streaming'}
              >
                Pause
              </button>
              <button
                className="button secondary"
                onClick={stop}
                disabled={!hasMedia && camera.status !== 'requesting' && !error}
              >
                Stop
              </button>
            </div>
            <button className="text-button" onClick={sample}>
              Try sample image <span aria-hidden="true">↗</span>
            </button>
          </div>
          {error && (
            <div className="error-message" role="alert">
              <strong>Something needs attention.</strong>
              <span>{error}</span>
            </div>
          )}
          {pose.frame?.status === 'no_pose' && (
            <div className="info-message" role="status">
              NO DATA — no person was detected. Improve lighting and keep your body in view.
            </div>
          )}
        </section>
        <aside className="camera-sidebar">
          <SessionPanel />
          <section className="sidebar-card">
            <p className="eyebrow">FRAME SETUP</p>
            <h2>A clear starting point.</h2>
            <label className="field-label" htmlFor="view">
              Assessment view
            </label>
            <select
              id="view"
              value={view}
              onChange={(event) => setView(event.target.value as View)}
            >
              <option value="front">Front view</option>
              <option value="side">Side view</option>
            </select>
            <p className="field-help">
              Calibration and measurements currently support the front view. Side-view analysis is
              not implemented yet.
            </p>
            <ol className="setup-steps">
              <li>
                <span>01</span>
                <div>
                  <strong>Find good light</strong>
                  <p>Face a light source and avoid a bright background.</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <strong>Leave some room</strong>
                  <p>Keep your body visible and the camera steady.</p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <strong>Make it yours</strong>
                  <p>Camera preview is mirrored. The sample is shown as provided.</p>
                </div>
              </li>
            </ol>
          </section>
          <section className="sidebar-card" aria-label="Posture assessment">
            <p className="eyebrow">LIVE ASSESSMENT</p>
            <h2>Compare with your starting point.</h2>
            <p className="field-help">
              Sit in your usual position and keep your face and shoulders visible while the camera
              collects a short reference.
            </p>
            <div className="camera-buttons assessment-buttons">
              <button
                className="button primary"
                onClick={() => {
                  session.clearAssessment();
                  if (assessment.isCalibrating) assessment.resetCalibration();
                  else assessment.startCalibration();
                }}
                disabled={!canCalibrate && !assessment.isCalibrating}
              >
                {assessment.isCalibrating
                  ? 'Cancel calibration'
                  : assessment.reference
                    ? 'Calibrate again'
                    : 'Calibrate'}
              </button>
            </div>
            <p className="assessment-status" role="status">
              {assessment.calibration.status === 'collecting'
                ? `Calibrating: ${assessment.calibration.validSamples} / ${assessment.calibrationConfig.minimumSamples} stable frames, ${(
                    assessment.calibration.elapsedMs / 1000
                  ).toFixed(
                    1,
                  )} / ${(assessment.calibrationConfig.minimumDurationMs / 1000).toFixed(0)} sec.`
                : assessment.calibration.status === 'ready'
                  ? `Reference ready (${assessment.calibration.validSamples} frames).`
                  : source === 'sample'
                    ? 'Start the live camera to calibrate.'
                    : view !== 'front'
                      ? 'Select Front view to calibrate.'
                      : 'Start the camera, then calibrate your usual position.'}
            </p>
            <div className="assessment-result" aria-live="polite">
              <strong>
                {assessment.result?.state === 'WITHIN_REFERENCE'
                  ? 'Within your reference'
                  : assessment.result?.state === 'DEVIATION'
                    ? 'Change from your reference detected'
                    : 'No assessment yet'}
              </strong>
              <span>{assessmentMessage(source, assessment.result)}</span>
            </div>
          </section>
          <section className="runtime-card" aria-label="Pose runtime status">
            <div className="runtime-heading">
              <span className="eyebrow">POSE RUNTIME</span>
              <span className="runtime-symbol">⌁</span>
            </div>
            <h2>
              Landmarks,
              <br />
              before conclusions.
            </h2>
            <dl>
              <div>
                <dt>Model</dt>
                <dd>MediaPipe Pose Lite</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd>Web Worker · CPU</dd>
              </div>
              <div>
                <dt>Landmarks</dt>
                <dd data-testid="landmark-count">{pose.frame?.landmarks.length ?? '—'}</dd>
              </div>
              <div>
                <dt>Frame scheduling</dt>
                <dd>Up to 12 fps</dd>
              </div>
            </dl>
            <p role="status" data-testid="pose-status">
              {status}
            </p>
            <p className="runtime-footnote">
              The score is an experimental comparison with your own reference, not a diagnosis.
            </p>
          </section>
        </aside>
      </div>
      <details className="contract-details">
        <summary>Integration details</summary>
        <p>
          Draft contract v0.1.0 · Live frames are not sent to the API. Coordinates describe the
          original, unmirrored image.
        </p>
        <pre>
          {JSON.stringify(
            {
              cameraEvent: camera.lastEvent,
              pose: pose.frame
                ? {
                    timestampMs: pose.frame.timestampMs,
                    view: pose.frame.view,
                    source: pose.frame.source,
                    status: pose.frame.status,
                    imageSize: pose.frame.imageSize,
                    landmarkCount: pose.frame.landmarks.length,
                    pipeline: pose.frame.pipeline,
                  }
                : null,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </div>
  );
}
