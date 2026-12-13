import type React from 'react';
import { memo, useEffect, useRef } from 'react';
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

interface DriftingEmber {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  radius: number;
  seed: number;
  alpha: number;
  u: number;
}

interface PeakCandidate {
  x: number;
  y: number;
  u: number;
  energy: number;
}

const COLS = 36;
const ROWS = 6;
const MUSIC_BARS = 72;
const MAX_EMBERS = 36;

function createEmberPool(): DriftingEmber[] {
  return Array.from({ length: MAX_EMBERS }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 1,
    radius: 1,
    seed: 0,
    alpha: 0,
    u: 0.5,
  }));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const AcousticParticleField = memo(function AcousticParticleField({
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
  const prevModeRef = useRef<'narration' | 'music'>(mode);
  const modeMixRef = useRef<number>(mode === 'music' ? 1 : 0);
  const ampRef = useRef(0);
  const phaseRef = useRef(0);
  const silentFramesRef = useRef(0);
  const fallbackMixRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const spawnCooldownRef = useRef<number>(0);
  const embersRef = useRef<DriftingEmber[]>(createEmberPool());
  const timeDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const musicEnergyRef = useRef<Float32Array<ArrayBuffer>>(new Float32Array(MUSIC_BARS));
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

    const spawnEmber = (
      x: number,
      y: number,
      u: number,
      opts?: { vy?: number; life?: number; radius?: number; alpha?: number }
    ) => {
      const pool = embersRef.current;
      for (let i = 0; i < pool.length; i += 1) {
        const e = pool[i];
        if (!e.active) {
          e.active = true;
          e.x = x;
          e.y = y;
          e.vx = (Math.random() - 0.5) * 7;
          e.vy = opts?.vy ?? -(10 + Math.random() * 14);
          e.age = 0;
          e.life = opts?.life ?? (2.2 + Math.random() * 2.0);
          e.radius = opts?.radius ?? (0.65 + Math.random() * 0.75);
          e.seed = Math.random() * Math.PI * 2;
          e.alpha = opts?.alpha ?? (0.48 + Math.random() * 0.34);
          e.u = clamp(u, 0, 1);
          return;
        }
      }
    };

    let isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.5 : 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width: rect.width, height: rect.height };
    };

    let lastDrawMs = 0;
    const renderFrame = (nowMs: number = performance.now(), force = false) => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;

      if (!force && !prefersReducedMotion && isMobileViewport && lastDrawMs > 0 && nowMs - lastDrawMs < 32) {
        rafRef.current = requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawMs = nowMs;

      const dt =
        lastTimeRef.current > 0
          ? clamp((nowMs - lastTimeRef.current) / 1000, 0.008, 0.05)
          : 0.016;
      lastTimeRef.current = nowMs;

      ctx.clearRect(0, 0, width, height);

      const active = playingRef.current;
      const isLit = lampOnRef.current;
      const currentMode = modeRef.current;
      const targetMix = currentMode === 'music' ? 1 : 0;

      if (prevModeRef.current !== currentMode) {
        prevModeRef.current = currentMode;
        if (!prefersReducedMotion) {
          // 切换朗读 / 音乐时在中轴触发少量过渡星尘辅助打散重组
          const midY = height * 0.52;
          for (let k = 0; k < 5; k += 1) {
            const u = 0.16 + (k / 4) * 0.68 + (Math.random() - 0.5) * 0.04;
            spawnEmber(u * width, midY + (Math.random() - 0.5) * 14, u, {
              vy: -(8 + Math.random() * 10),
              life: 1.1 + Math.random() * 0.6,
              radius: 0.75 + Math.random() * 0.45,
              alpha: 0.42,
            });
          }
        }
      }

      if (prefersReducedMotion) {
        modeMixRef.current = targetMix;
      } else {
        const mixLerp = 1 - Math.exp(-dt * 7.2);
        modeMixRef.current += (targetMix - modeMixRef.current) * mixLerp;
        if (Math.abs(targetMix - modeMixRef.current) < 0.004) {
          modeMixRef.current = targetMix;
        }
      }

      const musicWeight = clamp(modeMixRef.current, 0, 1);
      const narrationWeight = 1 - musicWeight;
      const isMorphing = Math.abs(targetMix - modeMixRef.current) > 0.004;

      if (!prefersReducedMotion) {
        const targetAmp = active ? 1 : 0;
        ampRef.current += (targetAmp - ampRef.current) * (active ? 0.16 : 0.1);
        phaseRef.current += (active ? (musicWeight > 0.5 ? 0.048 : 0.055) : 0.015) * (dt / 0.016);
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
      const progressU = clamp(progressRef.current / 100, 0, 1);

      // 实时读取自由丁达尔光束在舞台上的落点，驱动粒子受光高光偏移
      const rawFocusX = beamFocusRef?.current?.xNorm ?? 0.46;
      const focusU = clamp(rawFocusX, 0.08, 0.92);

      const peakCandidates: PeakCandidate[] = [];

      // 1. 音乐频谱光丝层（在 musicWeight > 0.005 时平滑舒展显现）
      if (musicWeight > 0.005) {
        const bars = musicEnergyRef.current;
        const spread = width * (0.76 + 0.1 * musicWeight);
        const left = (width - spread) / 2;
        const ringEnergy = Math.min(1, rms * 4) * amp;
        const weightAlpha = Math.pow(musicWeight, 0.85);
        const scaleMorph = 0.35 + 0.65 * musicWeight;

        const halo = ctx.createRadialGradient(
          width * 0.5,
          midY,
          0,
          width * 0.5,
          midY,
          width * 0.24 * scaleMorph
        );
        halo.addColorStop(0, `rgba(255, 255, 255, ${0.055 * ringEnergy * weightAlpha})`);
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);

        for (let ring = 0; ring < 3; ring += 1) {
          ctx.beginPath();
          ctx.ellipse(
            width * 0.5,
            midY,
            (width * (0.18 + ring * 0.13) + ringEnergy * 7) * scaleMorph,
            (height * (0.14 + ring * 0.065) + ringEnergy * 3) * scaleMorph,
            0,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = `rgba(245, 248, 255, ${(0.09 - ring * 0.018) * (isLit ? 1 : 1.3) * weightAlpha})`;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }

        const baseline = ctx.createLinearGradient(left, 0, left + spread, 0);
        baseline.addColorStop(0, 'rgba(245, 248, 255, 0)');
        baseline.addColorStop(0.2, `rgba(245, 248, 255, ${0.12 * weightAlpha})`);
        baseline.addColorStop(0.5, `rgba(255, 255, 255, ${0.38 * weightAlpha})`);
        baseline.addColorStop(0.8, `rgba(245, 248, 255, ${0.12 * weightAlpha})`);
        baseline.addColorStop(1, 'rgba(245, 248, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(left, midY);
        ctx.lineTo(left + spread, midY);
        ctx.strokeStyle = baseline;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        for (let i = 0; i < MUSIC_BARS; i += 1) {
          const u = i / (MUSIC_BARS - 1);
          const mirroredU = Math.abs(u - 0.5) * 2;
          const x = left + u * spread;
          const fdIdx = fd
            ? Math.min(fd.length - 1, Math.floor(Math.pow(mirroredU, 1.3) * fd.length * 0.64))
            : 0;
          const liveEnergy =
            active && fd && analyser && !prefersReducedMotion
              ? Math.pow(fd[fdIdx] / 255, 1.25)
              : 0;
          const syntheticEnergy = Math.max(
            0.08,
            0.42 +
              Math.sin(phaseRef.current * 1.45 + mirroredU * 8) * 0.23 +
              Math.cos(phaseRef.current * 0.85 + u * 19) * 0.12
          );
          const targetEnergy = prefersReducedMotion
            ? 0.2 + Math.sin(u * Math.PI * 6) * 0.06
            : active
              ? liveEnergy * (1 - fallbackMixRef.current) +
                syntheticEnergy * fallbackMixRef.current
              : 0;
          const smoothing = targetEnergy > bars[i] ? 0.26 : 0.1;
          bars[i] = prefersReducedMotion
            ? targetEnergy
            : bars[i] + (targetEnergy - bars[i]) * smoothing;

          const edgeEnv = Math.pow(Math.sin(Math.PI * u), 0.38);
          const energy = bars[i] * amp * edgeEnv;
          const barHeight = Math.min(height * 0.43, (2 + energy * height * 0.5) * scaleMorph);
          const spotlightBoost = isLit
            ? Math.max(0.5, 1.24 - Math.abs(u - focusU) * 0.78)
            : 1.08 - Math.abs(u - 0.5) * 0.24;
          const passedBoost = u <= progressU ? 1.08 : 0.82;
          const barAlpha =
            Math.min(
              0.9,
              (0.14 + energy * 1.3) * spotlightBoost * passedBoost * (isLit ? 1 : 1.14)
            ) * weightAlpha;

          ctx.beginPath();
          ctx.moveTo(x, midY - barHeight);
          ctx.lineTo(x, midY + barHeight);
          ctx.strokeStyle = `rgba(245, 248, 255, ${barAlpha})`;
          ctx.lineWidth = i % 6 === 0 ? 1.2 : 0.75;
          ctx.lineCap = 'round';
          ctx.stroke();

          if (i % 2 === 0) {
            const radius = Math.min(1.7, 0.5 + energy * 2.2);
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, barAlpha * 0.9)})`;
            ctx.beginPath();
            ctx.moveTo(x + radius, midY - barHeight);
            ctx.arc(x, midY - barHeight, radius, 0, Math.PI * 2);
            ctx.moveTo(x + radius, midY + barHeight);
            ctx.arc(x, midY + barHeight, radius, 0, Math.PI * 2);
            ctx.fill();
          }

          if (musicWeight > 0.5 && active && !prefersReducedMotion && energy > 0.26) {
            peakCandidates.push({ x, y: midY - barHeight, u, energy });
          }
        }
      }

      // 2. 朗读 3D 粒子光幕层（切换时向中轴柔和收拢 / 展开）
      if (narrationWeight > 0.005) {
        const weightAlpha = Math.pow(narrationWeight, 0.85);
        const spreadScale = 0.55 + 0.45 * narrationWeight;
        ctx.lineCap = 'butt';

        for (let r = 0; r < ROWS; r += 1) {
          const depth = r / (ROWS - 1);
          const perspective = (0.72 + depth * 0.36) * (0.94 + 0.06 * narrationWeight);
          const baseRowY = midY + (depth - 0.48) * (height * 0.32) * spreadScale;
          const rowShiftX = (depth - 0.5) * 14 * narrationWeight;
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
              waveDisp * height * 0.26 * amp * edgeEnv * (0.62 + depth * 0.52) * spreadScale;
            rowPointsX[c] = x;
            rowPointsY[c] = baseRowY + lift;
            rowEnergy[c] = energy;
          }

          ctx.beginPath();
          for (let c = 0; c < COLS; c += 1) {
            if (c === 0) ctx.moveTo(rowPointsX[c], rowPointsY[c]);
            else ctx.lineTo(rowPointsX[c], rowPointsY[c]);
          }
          const lineAlpha =
            (isLit
              ? 0.04 + depth * 0.09 + (active ? 0.06 : 0)
              : 0.05 + depth * 0.11 + (active ? 0.08 : 0)) * weightAlpha;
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
            const dotAlpha =
              Math.min(
                0.96,
                (0.16 + depth * 0.34 + energy * 0.42 * amp) *
                  edgeEnv *
                  spotlightBoost *
                  passedBoost *
                  blindFactor
              ) * weightAlpha;

            if (depth > 0.52 && (energy * amp > 0.2 || !isLit)) {
              ctx.beginPath();
              ctx.fillStyle = `rgba(255, 255, 255, ${dotAlpha * (isLit ? 0.18 : 0.24)})`;
              ctx.arc(x, y, radius * 2.5, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.beginPath();
            ctx.fillStyle = `rgba(245, 248, 255, ${dotAlpha})`;
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();

            if (
              narrationWeight >= 0.5 &&
              active &&
              !prefersReducedMotion &&
              depth >= 0.35 &&
              energy * amp > 0.3
            ) {
              peakCandidates.push({ x, y, u, energy });
            }
          }
        }
      }

      // 3. 波峰逸散流动微粒生成与 2D 卷曲场飘散（对象池上限 36 颗）
      if (active && !prefersReducedMotion) {
        spawnCooldownRef.current -= dt;
        if (spawnCooldownRef.current <= 0 && peakCandidates.length > 0) {
          if (Math.random() < 0.72) {
            const pick = peakCandidates[Math.floor(Math.random() * peakCandidates.length)];
            spawnEmber(pick.x, pick.y, pick.u);
          }
          spawnCooldownRef.current = 0.09 + Math.random() * 0.07;
        }
      }

      let hasActiveEmbers = false;
      const pool = embersRef.current;
      const fieldTime = nowMs * 0.0007;
      for (let i = 0; i < pool.length; i += 1) {
        const ember = pool[i];
        if (!ember.active) continue;

        if (!prefersReducedMotion) {
          ember.age += dt;
          if (ember.age >= ember.life || ember.y < -10) {
            ember.active = false;
            continue;
          }
          const nx = ember.x * 0.018;
          const ny = ember.y * 0.025;
          const tSeed = fieldTime + ember.seed;
          const curlVx = Math.cos(ny + tSeed) * 14 + Math.sin(nx * 0.7 - tSeed * 0.8) * 6;
          const curlVy = -Math.abs(Math.sin(nx + tSeed * 0.9)) * 8 - 10;
          ember.vx += (curlVx - ember.vx) * Math.min(1, dt * 2.4);
          ember.vy += (curlVy - ember.vy) * Math.min(1, dt * 1.8);
          ember.x += ember.vx * dt;
          ember.y += ember.vy * dt;
          ember.u = clamp(ember.x / width, 0, 1);
        }

        hasActiveEmbers = true;
        const lifeT = clamp(ember.age / ember.life, 0, 1);
        const fadeIn = Math.min(1, lifeT / 0.14);
        const fadeOut = Math.pow(1 - lifeT, 1.8);
        const spotlightMod = isLit
          ? Math.max(0.52, 1.24 - Math.abs(ember.u - focusU) * 0.82)
          : 1.08;
        const emberAlpha = clamp(ember.alpha * fadeIn * fadeOut * spotlightMod, 0, 0.85);

        if (emberAlpha > 0.01) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(255, 255, 255, ${(emberAlpha * 0.2).toFixed(4)})`;
          ctx.arc(ember.x, ember.y, ember.radius * 2.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.fillStyle = `rgba(245, 248, 255, ${emberAlpha.toFixed(4)})`;
          ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion && (active || ampRef.current > 0.025 || hasActiveEmbers || isMorphing)) {
        rafRef.current = requestAnimationFrame(renderFrame);
      } else {
        rafRef.current = null;
        lastTimeRef.current = 0;
      }
    };

    drawFrameRef.current = () => renderFrame(performance.now(), true);
    resize();
    renderFrame(performance.now(), true);

    const ro = new ResizeObserver(() => {
      resize();
      if (rafRef.current === null) {
        renderFrame(performance.now(), true);
      }
    });
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = 0;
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
});
