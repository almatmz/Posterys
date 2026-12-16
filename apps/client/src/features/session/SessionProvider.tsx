import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { LiveSessionController } from './live-session';
import { createSessionApi } from './session-api';

const SessionContext = createContext<LiveSessionController | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(() => new LiveSessionController(createSessionApi()));
  useEffect(() => {
    const tick = setInterval(() => controller.tick(), 1_000);
    const stop = () => {
      void controller.stop();
    };
    window.addEventListener('pagehide', stop);
    return () => {
      clearInterval(tick);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [controller]);
  return <SessionContext.Provider value={controller}>{children}</SessionContext.Provider>;
}

export function useSessionController() {
  const controller = useContext(SessionContext);
  if (!controller) throw new Error('SessionProvider is required.');
  return controller;
}

export function useSessionState() {
  const controller = useSessionController();
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot);
}
