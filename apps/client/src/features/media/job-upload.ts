export interface UploadReply {
  status: number;
  body: unknown;
}

export type JobUploader = (
  url: string,
  form: FormData,
  signal: AbortSignal,
  progress: (loaded: number, total: number | null) => void,
) => Promise<UploadReply>;

/** Upload byte counts come from the browser transport, including multipart overhead. */
export const uploadJob: JobUploader = (url, form, signal, progress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let timer: ReturnType<typeof setTimeout>;
    const finish = (error?: Error, reply?: UploadReply) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(reply!);
    };
    const abort = () => {
      finish(signal.reason instanceof Error ? signal.reason : new Error('Upload cancelled.'));
      xhr.abort();
    };
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        finish(new Error('Upload stalled for 30 seconds. You can retry the same submission.'));
        xhr.abort();
      }, 30_000);
    };
    xhr.open('POST', url);
    xhr.upload.onprogress = (event) => {
      if (settled) return;
      resetTimer();
      progress(event.loaded, event.lengthComputable && event.total > 0 ? event.total : null);
    };
    xhr.upload.onload = () => {
      // Server validation/acceptance may take time after the last uploaded byte.
      resetTimer();
    };
    xhr.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        if (xhr.status >= 200 && xhr.status < 300) {
          finish(new Error(`The processing service returned invalid JSON (HTTP ${xhr.status}).`));
          return;
        }
      }
      finish(undefined, { status: xhr.status, body });
    };
    xhr.onerror = () =>
      finish(
        new Error('Could not contact the processing service. Check the connection and retry.'),
      );
    xhr.onabort = () => finish(new Error('Upload cancelled.'));
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    else {
      resetTimer();
      xhr.send(form);
    }
  });

export async function decodeImageSize(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 25_000_000)
      throw new Error('The image exceeds 25 megapixels. Choose a smaller image.');
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}
