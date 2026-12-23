import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CameraPage } from './pages/CameraPage';
import { AssessmentPage } from './pages/AssessmentPage';
import { ResultsPage } from './pages/ResultsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HistoryPage } from './pages/HistoryPage';
import { useMediaAssessment } from './features/media/MediaAssessmentProvider';

type Page = 'monitor' | 'assessment' | 'results' | 'settings' | 'history';
function readPage(): Page {
  const hash = window.location.hash;
  if (hash === '#assessment') return 'assessment';
  if (hash === '#results') return 'results';
  if (hash === '#settings') return 'settings';
  if (hash === '#history') return 'history';
  return 'monitor';
}

function HealthBadge() {
  const [status, setStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    let active = true;
    setStatus('checking');
    const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
    void fetch(`${base}/health`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('API unavailable');
        const body = await response.json();
        if (body.status !== 'ok' || body.service !== 'posterys-api')
          throw new Error('Unexpected health response');
        if (active) setStatus('online');
      })
      .catch(() => {
        if (active) setStatus('offline');
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);
  return (
    <button
      className={`health-badge ${status}`}
      onClick={() => setAttempt((v) => v + 1)}
      title="Check the local API connection. Live camera processing works without it."
    >
      <span className="status-dot" />
      {status === 'online'
        ? 'API connected'
        : status === 'checking'
          ? 'Checking API'
          : 'API offline'}
    </button>
  );
}

export function App() {
  const [page, setPage] = useState<Page>(readPage);
  const currentPage = useRef(page);
  const media = useMediaAssessment();
  const cancelPending = useRef(media.cancelPending);
  cancelPending.current = media.cancelPending;
  const desktop =
    /Electron\//.test(navigator.userAgent) || window.location.protocol === 'posterys:';
  useEffect(() => {
    const navigate = () => {
      const next = readPage();
      if (currentPage.current === 'assessment' && next !== 'assessment') cancelPending.current();
      currentPage.current = next;
      setPage(next);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const resultsActive = page === 'results' || page === 'history';
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="site-header">
        <a className="brand" href="#camera" aria-label="Posterys monitor">
          Posterys <span>· {desktop ? 'Desktop' : 'Web'}</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#camera" aria-current={page === 'monitor' ? 'page' : undefined}>
            Monitor
          </a>
          <a href="#assessment" aria-current={page === 'assessment' ? 'page' : undefined}>
            Photo / video
          </a>
          <a href="#results" aria-current={resultsActive ? 'page' : undefined}>
            Results
          </a>
          <a href="#settings" aria-current={page === 'settings' ? 'page' : undefined}>
            Settings
          </a>
        </nav>
      </header>
      <main id="main-content" className="app-main" tabIndex={-1}>
        {page === 'monitor' ? (
          <CameraPage />
        ) : page === 'assessment' ? (
          <AssessmentPage />
        ) : page === 'results' ? (
          <ResultsPage />
        ) : page === 'settings' ? (
          <SettingsPage desktop={desktop} />
        ) : (
          <HistoryPage desktop={desktop} />
        )}
      </main>
      <footer className="site-footer">
        <span>Posterys · Preliminary, reference-based feedback.</span>
        <HealthBadge />
      </footer>
    </div>
  );
}
