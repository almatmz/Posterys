import { useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { CameraPage } from './pages/CameraPage';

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
      onClick={() => setAttempt((value) => value + 1)}
      title="Check API connection. Camera and sample analysis work without the API."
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
  const [page, setPage] = useState(() => (window.location.hash === '#camera' ? 'camera' : 'home'));
  useEffect(() => {
    const navigate = () => {
      setPage(window.location.hash === '#camera' ? 'camera' : 'home');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#home" aria-label="Posterys home">
          <span className="brand-mark">
            p<span />
          </span>
          posterys<span className="brand-period">.</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#home" aria-current={page === 'home' ? 'page' : undefined}>
            Overview
          </a>
          <a href="#camera" aria-current={page === 'camera' ? 'page' : undefined}>
            Camera lab
          </a>
        </nav>
        <HealthBadge />
      </header>
      <main>{page === 'camera' ? <CameraPage /> : <HomePage />}</main>
      <footer className="site-footer">
        <span>
          POSTERYS <span className="footer-divider">/</span> A little more awareness.
        </span>
        <span>POST-15 · Development preview</span>
      </footer>
    </div>
  );
}
