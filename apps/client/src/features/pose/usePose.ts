import { useEffect, useState } from 'react';
import type { FrameLightingMetrics, PoseFrame, View } from '../../../../../contracts/types';
import { sampleFrameLighting } from '../quality/lighting-sampler';
import { PoseRuntime } from './pose-runtime';

interface PoseState {
  phase: 'idle' | 'loading' | 'running' | 'error';
  frame: PoseFrame | null;
  lighting: FrameLightingMetrics | null;
  error: string | null;
}
const idle: PoseState = { phase: 'idle', frame: null, lighting: null, error: null };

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
    let failed = false;
    let readyAt = 0;
    let lastMediaTime = -1;
    let lastMediaProgress = 0;
    let runtime: PoseRuntime;
    try {
      runtime = new PoseRuntime();
    } catch (error) {
      setState({
        phase: 'error',
        frame: null,
        lighting: null,
        error:
          error instanceof Error ? error.message : 'Web Workers are unavailable in this browser',
      });
      return;
    }
    setState({ phase: 'loading', frame: null, lighting: null, error: null });
    const fail = (error: unknown) => {
      if (failed) return;
      failed = true;
      if (!cancelled)
        setState({
          phase: 'error',
          frame: null,
          lighting: null,
          error: error instanceof Error ? error.message : 'Pose processing failed',
        });
      runtime.dispose();
    };
    async function infer() {
      const lighting = sampleFrameLighting(source);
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
      if (!cancelled && !failed) {
        setState({ phase: 'running', frame, lighting, error: null });
      }
    }
    async function tick(now: number) {
      if (cancelled || failed) return;
      const video = source as HTMLVideoElement;
      if (
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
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
        readyAt = performance.now();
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
    const freshness =
      mode === 'camera'
        ? setInterval(() => {
            if (cancelled || failed || !readyAt) return;
            const now = performance.now();
            const video = source as HTMLVideoElement;
            if (video.readyState >= 2 && video.currentTime !== lastMediaTime) {
              lastMediaTime = video.currentTime;
              lastMediaProgress = now;
            }
            if (now - (lastMediaProgress || readyAt) > 5_000) {
              fail(
                new Error(
                  'Camera frames stopped arriving. Stop the camera, check the device and try again.',
                ),
              );
              return;
            }
            setState((current) =>
              current.frame && now - current.frame.timestampMs > 1_000
                ? { ...current, frame: null, lighting: null }
                : current,
            );
          }, 250)
        : undefined;
    return () => {
      cancelled = true;
      clearInterval(freshness);
      cancelAnimationFrame(animation);
      runtime.dispose();
    };
  }, [source, mode, view]);
  return state;
}
