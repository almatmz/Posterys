import { useEffect } from 'react';

interface Props {
  stream: MediaStream | null;
  video: HTMLVideoElement | null;
  onVideo: (video: HTMLVideoElement | null) => void;
  onError: (message: string) => void;
  hidden: boolean;
}

export function CameraPreview({ stream, video, onVideo, onError, hidden }: Props) {
  useEffect(() => {
    if (!video) return;
    let cancelled = false;
    video.srcObject = stream;
    if (stream)
      void video.play().catch(() => {
        if (!cancelled)
          onError('The camera opened, but preview playback failed. Stop and try again.');
      });
    return () => {
      cancelled = true;
      video.srcObject = null;
    };
  }, [stream, video, onError]);
  return (
    <video
      ref={onVideo}
      className={`camera-media mirrored${hidden ? ' media-hidden' : ''}`}
      autoPlay
      muted
      playsInline
      aria-label="Live camera preview"
    />
  );
}
