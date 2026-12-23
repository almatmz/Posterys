import { useEffect, useRef } from 'react';
import type { PoseFrame } from '../../../../../contracts/types';

const connections = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 7],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 8],
  [9, 10],
  [11, 12],
  [11, 13],
  [13, 15],
  [15, 17],
  [15, 19],
  [15, 21],
  [17, 19],
  [12, 14],
  [14, 16],
  [16, 18],
  [16, 20],
  [16, 22],
  [18, 20],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [24, 26],
  [25, 27],
  [26, 28],
  [27, 29],
  [28, 30],
  [29, 31],
  [30, 32],
  [27, 31],
  [28, 32],
];

export function PoseOverlay({ frame, mirrored }: { frame: PoseFrame | null; mirrored: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!frame) return;
    canvas.width = frame.imageSize.width;
    canvas.height = frame.imageSize.height;
    const visible = (i: number) => frame.landmarks[i]?.visibility >= 0.5;
    context.strokeStyle = '#57e5d1';
    context.fillStyle = '#57e5d1';
    context.lineWidth = Math.max(2, canvas.width / 350);
    for (const [a, b] of connections) {
      if (!visible(a) || !visible(b)) continue;
      context.beginPath();
      context.moveTo(frame.landmarks[a].x * canvas.width, frame.landmarks[a].y * canvas.height);
      context.lineTo(frame.landmarks[b].x * canvas.width, frame.landmarks[b].y * canvas.height);
      context.stroke();
    }
    frame.landmarks.forEach((point, i) => {
      if (!visible(i)) return;
      context.beginPath();
      context.arc(
        point.x * canvas.width,
        point.y * canvas.height,
        Math.max(3, canvas.width / 210),
        0,
        Math.PI * 2,
      );
      context.fill();
    });
  }, [frame]);
  return (
    <canvas
      ref={ref}
      className={`pose-overlay${mirrored ? ' mirrored' : ''}`}
      aria-label="Pose landmark overlay"
    />
  );
}
