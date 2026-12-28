import { useEffect, useRef, useState } from 'react';
import { useMediaAssessment } from './MediaAssessmentProvider';
import { inspectVideo, type VideoMetadata } from './video-sampling';

export function VideoPreview() {
  const media = useMediaAssessment();
  const report = useRef(media.setInputError);
  report.current = media.setInputError;
  const [checked, setChecked] = useState<{
    file: File;
    metadata?: VideoMetadata;
    error?: string;
  } | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const file = media.file;
    if (!file) return;
    const controller = new AbortController();
    void inspectVideo(file, controller.signal)
      .then((metadata) => {
        if (!controller.signal.aborted) setChecked({ file, metadata });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'This video could not be opened.';
        setChecked({ file, error: message });
        report.current(message);
      });
    return () => controller.abort();
  }, [media.file]);
  const current = checked?.file === media.file ? checked : null;
  useEffect(() => {
    const video = player.current;
    return () => {
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [media.previewUrl, current?.metadata]);
  return (
    <div className="video-preview">
      {current?.metadata && media.previewUrl ? (
        <>
          <video
            ref={player}
            src={media.previewUrl}
            controls
            muted
            playsInline
            preload="metadata"
            aria-label="Selected video preview"
            onError={() =>
              report.current('This MP4 cannot be played in this runtime. Try an H.264 MP4.')
            }
          />
          <p className="field-help">
            {(current.metadata.durationMs / 1000).toFixed(2)} s ·{' '}
            {current.metadata.sourceSize.width} × {current.metadata.sourceSize.height} · preview
            stays local
          </p>
        </>
      ) : (
        <p className="field-help" role="status">
          {current?.error ?? 'Checking MP4 duration and format locally…'}
        </p>
      )}
    </div>
  );
}
