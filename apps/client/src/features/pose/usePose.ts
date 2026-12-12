import { useEffect, useState } from 'react';
import type { PoseFrame, View } from '../../../../../contracts/types';
import { PoseRuntime } from './pose-runtime';

interface PoseState {
  phase: 'idle' | 'loading' | 'running' | 'error';
  frame: PoseFrame | null;
  error: string | null;
}
const idle: PoseState = { phase: 'idle', frame: null, error: null };

export function usePose(
  source: HTMLVideoElement | HTMLImageElement | null,
  mode: 'camera' | 'sample' | 'idle',
  view: View,
) {
  const [state, setState] = useState<PoseState>(idle);
  useEffect(() => {
    if (!source || mode === 'idle') {
      setState(idle);
      return;
    }
    let cancelled = false;
    let animation = 0;
    let lastVideoTime = -1;
    let lastInference = -Infinity;
    let runtime: PoseRuntime;
    try {
      runtime = new PoseRuntime();
    } catch (error) {
      setState({
        phase: 'error',
        frame: null,
        error:
          error instanceof Error ? error.message : 'Web Workers are unavailable in this browser',
      });
      return;
    }
    setState({ phase: 'loading', frame: null, error: null });
    const fail = (error: unknown) => {
      if (!cancelled)
        setState({
          phase: 'error',
          frame: null,
          error: error instanceof Error ? error.message : 'Pose processing failed',
        });
      runtime.dispose();
    };
    async function infer() {
      const bitmap = await createImageBitmap(source!);
      if (cancelled) {
        bitmap.close();
        return;
      }
      const frame = await runtime.detect(
        bitmap,
        performance.now(),
        view,
        mode as 'camera' | 'sample',
      );
      if (!cancelled) setState({ phase: 'running', frame, error: null });
    }
    async function tick(now: number) {
      if (cancelled) return;
      const video = source as HTMLVideoElement;
      if (
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime &&
        now - lastInference >= 1000 / 12
      ) {
        lastVideoTime = video.currentTime;
        lastInference = now;
        try {
          await infer();
        } catch (error) {
          fail(error);
          return;
        }
      }
      // Only one inference is in flight; old frames are skipped instead of queued.
      if (!cancelled) animation = requestAnimationFrame((time) => void tick(time));
    }
    void (async () => {
      try {
        await runtime.init();
        if (cancelled) return;
        if (mode === 'sample') {
          await (source as HTMLImageElement).decode();
          if (!cancelled) await infer();
        } else {
          animation = requestAnimationFrame((time) => void tick(time));
        }
      } catch (error) {
        fail(error);
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(animation);
      runtime.dispose();
    };
  }, [source, mode, view]);
  return state;
}
