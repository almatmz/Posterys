import { useEffect, useRef, useState } from 'react';
import type { Sensitivity } from '../assessment/smoothing';

/** Serialize settings updates so rapid changes cannot overwrite a newer choice. */
export function useSensitivitySync(sessionId: string | null, sensitivity: Sensitivity) {
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setError(null);
    if (!sessionId) return;
    const base = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
    queue.current = queue.current.then(async () => {
      if (!current) return;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await fetch(`${base}/sessions/${encodeURIComponent(sessionId)}/settings`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sensitivity }),
          signal: controller.signal,
        });
        if (!response.ok || (await response.json()).sensitivity !== sensitivity) {
          throw new Error('Settings were not confirmed.');
        }
      } catch {
        if (current)
          setError('Sensitivity is active locally. Session settings could not be synchronized.');
      } finally {
        clearTimeout(timeout);
      }
    });
    return () => {
      current = false;
    };
  }, [sessionId, sensitivity, attempt]);
  return { error, retry: () => setAttempt((n) => n + 1) };
}
