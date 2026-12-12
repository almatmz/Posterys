import { useCallback, useState } from 'react';
import type { View } from '../../../../contracts/types';
import { useCamera } from '../features/camera/useCamera';
import { CameraPreview } from '../features/camera/CameraPreview';
import { PoseOverlay } from '../features/pose/PoseOverlay';
import { usePose } from '../features/pose/usePose';

export function CameraPage() {
  const camera = useCamera();
  const [source, setSource] = useState<'camera' | 'sample'>('camera');
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [sampleVersion, setSampleVersion] = useState(0);
  const [view, setView] = useState<View>('front');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const onPlaybackError = useCallback((message: string) => setPlaybackError(message), []);
  const mode =
    source === 'sample'
      ? 'sample'
      : camera.status === 'streaming' && !playbackError
        ? 'camera'
        : 'idle';
  const pose = usePose(source === 'sample' ? image : video, mode, view);
  const active = camera.status === 'streaming' || camera.status === 'paused';
  const hasMedia = active || source === 'sample';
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
              This labels the input for the analysis contract. View-specific measurements are not
              connected yet.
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
              Detection is not a posture score. Calibration and assessment belong to the next
              integration.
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
