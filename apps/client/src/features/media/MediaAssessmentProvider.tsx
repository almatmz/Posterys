import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { View } from '../../../../../contracts/types';
import { ImageAssessmentRequest } from './image-assessment-request';

function useMediaModel() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [view, setViewState] = useState<View>('front');
  const [consent, setConsentState] = useState(false);
  const [inputError, setInputError] = useState('');
  const [request] = useState(() => new ImageAssessmentRequest());
  const state = useSyncExternalStore(request.subscribe, request.getSnapshot);
  const intent = useRef(0);
  useEffect(() => () => request.cancel(), [request]);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function invalidate() {
    ++intent.current;
    request.cancel();
  }
  function chooseFile(next: File | null) {
    invalidate();
    setConsentState(false);
    let error = '';
    if (next) {
      if (!/\.(jpe?g|png)$/i.test(next.name))
        error = 'Choose a JPEG or PNG image. MP4 is not supported yet.';
      else if (!next.size) error = 'The selected file is empty.';
      else if (next.size > 10 * 1024 * 1024) error = 'The image is larger than 10 MB (10 MiB).';
    }
    setInputError(error);
    setFile(error ? null : next);
  }
  function setView(value: View) {
    invalidate();
    setViewState(value);
    setConsentState(false);
  }
  function setConsent(value: boolean) {
    if (!value) invalidate();
    setConsentState(value);
  }
  function cancelPending() {
    if (request.getSnapshot().submitting) {
      invalidate();
      setConsentState(false);
    }
  }
  function reportInputError(message: string) {
    if (message) {
      invalidate();
      setConsentState(false);
    }
    setInputError(message);
  }
  async function submit() {
    if (!file || !consent || inputError) return false;
    const current = ++intent.current;
    await request.submit(file, view);
    return current === intent.current && !!request.getSnapshot().result;
  }
  return {
    ...state,
    file,
    previewUrl: preview?.file === file ? preview.url : null,
    view,
    consent,
    inputError,
    chooseFile,
    setView,
    setConsent,
    setInputError: reportInputError,
    cancelPending,
    submit,
  };
}
const MediaContext = createContext<ReturnType<typeof useMediaModel> | null>(null);
export function MediaAssessmentProvider({ children }: { children: ReactNode }) {
  const model = useMediaModel();
  return <MediaContext.Provider value={model}>{children}</MediaContext.Provider>;
}
export function useMediaAssessment() {
  const model = useContext(MediaContext);
  if (!model) throw new Error('MediaAssessmentProvider is required.');
  return model;
}
