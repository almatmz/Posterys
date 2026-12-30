import { useMemo, useState } from 'react';
import { FullBodyMeasurements } from '../assessment/FullBodyMeasurements';
import { usePose } from '../pose/usePose';
import { PoseOverlay } from '../pose/PoseOverlay';
import { evaluateFrameQuality } from '../quality/frame-quality';
import { QualityPanel } from '../quality/QualityPanel';
import { useMediaAssessment } from './MediaAssessmentProvider';

export function ImagePreview({ result = false }: { result?: boolean }) {
  const media = useMediaAssessment();
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const currentImage = image?.src === media.previewUrl ? image : null;
  const pose = usePose(currentImage, currentImage ? 'sample' : 'idle', media.view);
  const previewQuality = useMemo(
    () =>
      currentImage && pose.frame && pose.phase === 'running'
        ? evaluateFrameQuality(pose.frame, {
            mode: 'full_body',
            lighting: pose.lighting,
          })
        : null,
    [currentImage, pose.frame, pose.lighting, pose.phase],
  );
  if (!media.previewUrl) return null;
  const visibility = pose.frame?.landmarks.length
    ? Math.round(
        (100 * pose.frame.landmarks.filter((p) => p.visibility >= 0.6).length) /
          pose.frame.landmarks.length,
      )
    : null;
  return (
    <>
      <div className={result ? 'result-image-stage' : 'assessment-preview'}>
        <img
          key={media.previewUrl}
          src={media.previewUrl}
          alt="Selected assessment image"
          onLoad={(event) => {
            const el = event.currentTarget;
            if (el.naturalWidth * el.naturalHeight > 25_000_000) {
              setImage(null);
              media.setInputError('The image exceeds 25 megapixels. Choose a smaller image.');
            } else setImage(el);
          }}
          onError={() => {
            setImage(null);
            media.setInputError('This image could not be opened. Choose a valid JPEG or PNG.');
          }}
        />
        <PoseOverlay frame={currentImage ? pose.frame : null} mirrored={false} />
        {result && (
          <span className="stage-label">
            {media.view === 'front' ? 'Front' : 'Side'} view · landmarks
          </span>
        )}
      </div>
      <p className="field-help" role="status">
        {pose.phase === 'loading'
          ? 'Checking person visibility locally…'
          : pose.phase === 'error'
            ? pose.error
            : pose.frame?.status === 'detected'
              ? `Person detected. Visible landmark ratio: ${visibility}%.`
              : pose.frame?.status === 'no_pose'
                ? 'No person detected in this image.'
                : 'Person visibility check is waiting for an image.'}
      </p>
      {!result && previewQuality && <QualityPanel quality={previewQuality} compact />}
      {result && (
        <FullBodyMeasurements frame={currentImage ? pose.frame : null} quality={previewQuality} />
      )}
    </>
  );
}
