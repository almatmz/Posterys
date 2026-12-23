import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SessionProvider } from './features/session/SessionProvider';
import { MediaAssessmentProvider } from './features/media/MediaAssessmentProvider';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <MediaAssessmentProvider>
        <App />
      </MediaAssessmentProvider>
    </SessionProvider>
  </StrictMode>,
);
