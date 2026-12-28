export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;
export const isVideoFile = (file: File) => /\.mp4$/i.test(file.name);

export function validateMediaFile(file: File, allowVideo: boolean): string {
  if (!/\.(jpe?g|png)$/i.test(file.name) && !(allowVideo && isVideoFile(file)))
    return allowVideo
      ? 'Choose a JPEG or PNG image, or an MP4 video.'
      : 'Choose a JPEG or PNG image. For MP4, select Assessment job.';
  if (!file.size) return 'The selected file is empty.';
  if (isVideoFile(file)) {
    if (file.size > VIDEO_MAX_BYTES) return 'The video is larger than 100 MiB.';
    if (file.type && file.type !== 'video/mp4')
      return 'This file is not labelled as MP4. Export it as an MP4 video.';
  } else if (file.size > IMAGE_MAX_BYTES) return 'The image is larger than 10 MB (10 MiB).';
  return '';
}
