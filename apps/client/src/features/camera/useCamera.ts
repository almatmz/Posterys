import { useEffect, useState, useSyncExternalStore } from 'react';
import { CameraService } from './camera-service';

export function useCamera() {
  const [service] = useState(() => new CameraService());
  const state = useSyncExternalStore(service.subscribe, service.getSnapshot);
  useEffect(() => {
    const unwatch = service.watchDevices();
    const stop = () => service.stop();
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      unwatch();
      service.stop();
    };
  }, [service]);
  return { ...state, service };
}
