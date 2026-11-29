import type React from 'react';
import { useEffect, useRef } from 'react';
import type { BeamFocusState } from './InteractiveSpotlight';

interface AcousticParticleFieldProps {
  isPlaying: boolean;
  progressPct: number;
  analyserRef: React.RefObject<AnalyserNode | null>;
  beamFocusRef?: React.RefObject<BeamFocusState>;
  lampOn?: boolean;
  mode?: 'narration' | 'music';
  className?: string;
}

const COLS = 36;
const ROWS = 6;

export function AcousticParticleField({
  isPlaying,
  progressPct,
  analyserRef,
  beamFocusRef,
  lampOn = true,
  mode = 'narration',
  className = '',
}: AcousticParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const playingRef = useRef(isPlaying);
  const progressRef = useRef(progressPct);
  const lampOnRef = useRef(lampOn);
  const modeRef = useRef<'narration' | 'music'>(mode);
  const ampRef = useRef(0);
  const phaseRef = useRef(0);
  const silentFramesRef = useRef(0);
  const fallbackMixRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const timeDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const drawFrameRef = useRef<() => void>(() => {});

  playingRef.current = isPlaying;
  progressRef.current = progressPct;
  lampOnRef.current = lampOn;
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width: rect.width, height: rect.height };
    };

    const renderFrame = () => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;

      ctx.clearRect(0, 0, width, height);

      const active = playingRef.current;
      const isLit = lampOnRef.current;
      const isMusic = modeRef.current === 'music';
      if (!prefersReducedMotion) {
        const targetAmp = active ? 1 : 0;
        ampRef.current += (targetAmp - ampRef.current) * (active ? 0.16 : 0.1);
        phaseRef.current += active ? (isMusic ? 0.048 : 0.055) : 0.015;
      } else {
        ampRef.current = active ? 0.45 : 0.12;
      }

      const analyser = analyserRef.current;
      let rms = 0;

      if (active && analyser && !prefersReducedMotion) {
        if (!timeDataRef.current || timeDataRef.current.length !== analyser.fftSize) {
          timeDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
          freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteTimeDomainData(timeDataRef.current);
        analyser.getByteFrequencyData(freqDataRef.current);

        let sumSq = 0;
        const td = timeDataRef.current;
        for (let i = 0; i < td.length; i += 1) {
          const norm = (td[i] - 128) / 128;
          sumSq += norm * norm;
        }
        rms = Math.sqrt(sumSq / td.length);
      }

      if (active && rms < 0.002 && !prefersReducedMotion) {
        silentFramesRef.current += 1;
      } else {
        silentFramesRef.current = 0;
      }

      const needFallback = active && (!analyser || silentFramesRef.current > 25);
      fallbackMixRef.current += ((needFallback ? 1 : 0) - fallbackMixRef.current) * 0.08;

      const td = timeDataRef.current;
      const fd = freqDataRef.current;
      const amp = Math.max(0.06, ampRef.current);
      const midY = height * 0.52;
      const progressU = Math.max(0, Math.min(1, progressRef.current / 100));

      // 实时读取自由丁达尔光束在舞台上的落点，驱动粒子受光高光偏移
      const rawFocusX = beamFocusRef?.current?.xNorm ?? 0.46;
      const focusU = Math.max(0.08, Math.min(0.92, rawFocusX));

      for (let r = 0; r < ROWS; r += 1) {
        const depth = r / (ROWS - 1);
        const perspective = 0.72 + depth * 0.36;
        const baseRowY = midY + (depth - 0.48) * (height * 0.32);
        const rowShiftX = (depth - 0.5) * 14;
        const rowPointsX = new Float32Array(COLS);
        const rowPointsY = new Float32Array(COLS);
        const rowEnergy = new Float32Array(COLS);

        for (let c = 0; c < COLS; c += 1) {
          const u = c / (COLS - 1);
          const xNorm = 0.5 + (u - 0.5) * perspective;
          const x = xNorm * width + rowShiftX;

          const edgeEnv = Math.pow(Math.sin(Math.PI * u), 1.15);

          const synthWave =
            Math.sin(u * Math.PI * 3.8 - phaseRef.current + depth * 1.45) * 0.52 +
            Math.cos(u * Math.PI * 8.2 + phaseRef.current * 0.75 - depth * 1.1) * 0.28 +
            Math.sin(u * Math.PI * 14.0 - phaseRef.current * 1.35) * 0.12;

          let liveEnergy = 0;
          let liveWave = synthWave * 0.22;

          if (active && td && fd && analyser && !prefersReducedMotion) {
            const tdIdx = Math.min(td.length - 1, Math.floor(u * (td.length - 1)));
            const fdIdx = Math.min(
              fd.length - 1,
              Math.floor(Math.abs(u - 0.5) * 2 * (fd.length * 0.58))
            );
            const timeVal = (td[tdIdx] - 128) / 128;
            const specVal = fd[fdIdx] / 255;
            liveEnergy = Math.min(1, specVal * 1.25 + Math.abs(timeVal) * 0.7);
            liveWave = timeVal * (1.5 + depth * 0.8) + synthWave * (0.28 + specVal * 0.9);
          }

          const energy =
            active && !prefersReducedMotion
              ? liveEnergy * (1 - fallbackMixRef.current) +
                (0.45 + 0.35 * Math.sin(phaseRef.current * 1.6 + u * 5)) * fallbackMixRef.current
              : 0.08;

          const waveDisp =
            liveWave * (1 - fallbackMixRef.current) + synthWave * fallbackMixRef.current;

          const lift =
            waveDisp * height * (isMusic ? 0.30 : 0.26) * amp * edgeEnv * (0.62 + depth * 0.52);
          rowPointsX[c] = x;
          rowPointsY[c] = baseRowY + lift;
          rowEnergy[c] = energy;
        }

        ctx.beginPath();
        for (let c = 0; c < COLS; c += 1) {
          if (c === 0) ctx.moveTo(rowPointsX[c], rowPointsY[c]);
          else ctx.lineTo(rowPointsX[c], rowPointsY[c]);
        }
        const lineAlpha = isLit
          ? 0.04 + depth * 0.09 + (active ? 0.06 : 0)
          : 0.05 + depth * 0.11 + (active ? 0.08 : 0);
        ctx.strokeStyle = `rgba(245, 247, 250, ${lineAlpha})`;
        ctx.lineWidth = 0.65 + depth * 0.55;
        ctx.stroke();

        for (let c = 0; c < COLS; c += 1) {
          const u = c / (COLS - 1);
          const x = rowPointsX[c];
          const y = rowPointsY[c];
          const energy = rowEnergy[c];
          const edgeEnv = Math.pow(Math.sin(Math.PI * u), 0.75);

          const spotlightBoost = isLit
            ? Math.max(0.52, 1.28 - Math.abs(u - focusU) * 0.9 - (1 - depth) * 0.14)
            : 1.08 - Math.abs(u - 0.5) * 0.32;
          const passedBoost = u <= progressU ? 1.18 : 0.92;
          const blindFactor = isLit ? 1 : 1.12;
          const radius = (0.75 + depth * 1.35 + energy * 1.25 * amp) * (0.7 + edgeEnv * 0.35);
          const alpha = Math.min(
            0.96,
            (0.16 + depth * 0.34 + energy * 0.42 * amp) *
              edgeEnv *
              spotlightBoost *
              passedBoost *
              blindFactor
          );

          if (depth > 0.52 && (energy * amp > 0.2 || !isLit)) {
            ctx.beginPath();
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * (isLit ? 0.18 : 0.24)})`;
            ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.beginPath();
          ctx.fillStyle = `rgba(245, 248, 255, ${alpha})`;
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion && (active || ampRef.current > 0.025)) {
        rafRef.current = requestAnimationFrame(renderFrame);
      } else {
        rafRef.current = null;
      }
    };

    drawFrameRef.current = renderFrame;
    resize();
    renderFrame();

    const ro = new ResizeObserver(() => {
      resize();
      if (rafRef.current === null) {
        renderFrame();
      }
    });
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [analyserRef, beamFocusRef]);

  useEffect(() => {
    if (rafRef.current === null) {
      drawFrameRef.current();
    }
  }, [isPlaying, progressPct, lampOn, mode]);

  return (
    <div
      className={`relative h-[104px] w-full overflow-hidden sm:h-[112px] ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
