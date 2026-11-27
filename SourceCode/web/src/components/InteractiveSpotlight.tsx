import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface BeamFocusState {
  xNorm: number;
  yNorm: number;
  pinned: boolean;
}

interface InteractiveSpotlightProps {
  lampOn: boolean;
  isPlaying: boolean;
  stageRef: React.RefObject<HTMLElement | null>;
  beamFocusRef: React.MutableRefObject<BeamFocusState>;
  onToggleLamp: () => void;
}

interface DustMote {
  u: number;
  v: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  twinkleSpeed: number;
}

interface Ripple {
  x: number;
  y: number;
  bornAt: number;
}

const DUST_COUNT = 54;
const PULL_TRIGGER_PX = 30;
const MAX_STRETCH_PX = 58;
const MAX_SWAY_PX = 26;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function createDustMotes(): DustMote[] {
  const list: DustMote[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    // 确定性分布的初态微尘，避免闪烁跳变
    const seed1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const seed2 = Math.sin(i * 78.233 + 1.7182) * 24634.6345;
    const r1 = seed1 - Math.floor(seed1);
    const r2 = seed2 - Math.floor(seed2);
    list.push({
      u: r1,
      v: r2,
      vx: (r1 - 0.5) * 0.00018,
      vy: -0.00006 - r2 * 0.00014,
      size: 0.7 + (i % 5) * 0.24,
      phase: r1 * Math.PI * 2,
      twinkleSpeed: 0.9 + r2 * 1.4,
    });
  }
  return list;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="switch"], [role="slider"], [data-no-light-pin]'
    )
  );
}

export function InteractiveSpotlight({
  lampOn,
  isPlaying,
  stageRef,
  beamFocusRef,
  onToggleLamp,
}: InteractiveSpotlightProps) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const lampOnRef = useRef(lampOn);
  const isPlayingRef = useRef(isPlaying);
  lampOnRef.current = lampOn;
  isPlayingRef.current = isPlaying;

  // 光柱控制与物理状态全部存放在 ref，保持 60fps 零组件重渲染
  const lightStateRef = useRef({
    fx: 0,
    fy: 0,
    initialized: false,
    lampAlpha: lampOn ? 1 : 0,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    downTracking: false,
    downX: 0,
    downY: 0,
    pinned: false,
    pinXNorm: 0.44,
    pinYNorm: 0.34,
  });
  const dustRef = useRef<DustMote[]>(createDustMotes());
  const ripplesRef = useRef<Ripple[]>([]);
  const lightRafRef = useRef<number | null>(null);

  // 右上角弹簧拉绳响应式基长与物理 refs
  const [isDesktopWidth, setIsDesktopWidth] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true
  );
  const baseCordLen = isDesktopWidth ? 88 : 64;

  const cordPathRef = useRef<SVGPathElement | null>(null);
  const cordWeightRef = useRef<SVGGElement | null>(null);
  const cordPhysicsRef = useRef({
    stretch: 0,
    sway: 0,
    velY: 0,
    velX: 0,
    dragging: false,
    triggered: false,
    startX: 0,
    startY: 0,
    moved: false,
  });
  const cordRafRef = useRef<number | null>(null);
  const sfxCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = () => setIsDesktopWidth(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (lightRafRef.current !== null) cancelAnimationFrame(lightRafRef.current);
      if (cordRafRef.current !== null) cancelAnimationFrame(cordRafRef.current);
      if (sfxCtxRef.current) {
        sfxCtxRef.current.close().catch(() => {});
        sfxCtxRef.current = null;
      }
    };
  }, []);

  // 主舞台丁达尔空气光柱 + 穿光显影浮尘渲染循环
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width: rect.width, height: rect.height };
      if (!lightStateRef.current.initialized) {
        lightStateRef.current.fx = rect.width * 0.44;
        lightStateRef.current.fy = rect.height * 0.34;
        lightStateRef.current.initialized = true;
      }
    };

    const drawStretchedEllipseGlow = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      stops: Array<[number, string]>
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      for (const [offset, color] of stops) {
        grad.addColorStop(offset, color);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) {
        if (!prefersReducedMotion) {
          lightRafRef.current = requestAnimationFrame(renderFrame);
        }
        return;
      }

      const st = lightStateRef.current;
      const t = nowMs * 0.001;

      const targetLampAlpha = lampOnRef.current ? 1 : 0;
      if (prefersReducedMotion) {
        st.lampAlpha = targetLampAlpha;
      } else {
        st.lampAlpha += (targetLampAlpha - st.lampAlpha) * 0.12;
      }

      // 确定目标焦点：定格 > 鼠标跟手/拖曳 > 默认温柔巡游
      let tx: number;
      let ty: number;
      if (st.pinned) {
        tx = st.pinXNorm * width;
        ty = st.pinYNorm * height;
      } else if (st.pointerActive) {
        tx = st.pointerX;
        ty = st.pointerY;
      } else if (prefersReducedMotion) {
        tx = width * 0.44;
        ty = height * 0.34;
      } else {
        tx = (0.48 + 0.23 * Math.sin(t * 0.22)) * width;
        ty = (0.36 + 0.18 * Math.sin(t * 0.17 + 1.1)) * height;
      }

      const lerpRate = prefersReducedMotion ? 1 : st.dragging ? 0.18 : st.pinned ? 0.09 : 0.048;
      st.fx += (tx - st.fx) * lerpRate;
      st.fy += (ty - st.fy) * lerpRate;

      beamFocusRef.current = {
        xNorm: clamp(st.fx / width, 0, 1),
        yNorm: clamp(st.fy / height, 0, 1),
        pinned: st.pinned,
      };

      ctx.clearRect(0, 0, width, height);

      const alpha = st.lampAlpha;
      if (alpha > 0.006) {
        // 隐形画外天窗光源（位于右栏左上方之外）
        const srcX = -width * 0.06;
        const srcY = -height * 0.14;
        const dx = st.fx - srcX;
        const dy = st.fy - srcY;
        const theta = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);
        const totalLen = Math.max(dist * 1.48, Math.hypot(width, height) * 0.94);

        const playGain = isPlayingRef.current ? 1.1 : 0.92;
        const dragFocus = st.dragging ? 1.12 : 1;
        const masterAlpha = alpha * playGain * dragFocus;
        const widthFactor = st.dragging ? 0.84 : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(srcX, srcY);
        ctx.rotate(theta);

        // 1. 宽幅空气漫射光羽（零几何硬边）
        drawStretchedEllipseGlow(totalLen * 0.48, 0, totalLen * 0.56, Math.max(190, width * 0.34) * widthFactor, [
          [0, `rgba(255, 255, 255, ${(0.075 * masterAlpha).toFixed(4)})`],
          [0.34, `rgba(236, 242, 252, ${(0.036 * masterAlpha).toFixed(4)})`],
          [0.68, `rgba(220, 228, 244, ${(0.01 * masterAlpha).toFixed(4)})`],
          [1, 'rgba(220, 228, 244, 0)'],
        ]);

        // 2. 柔焦主光柱
        drawStretchedEllipseGlow(totalLen * 0.44, 0, totalLen * 0.5, Math.max(96, width * 0.15) * widthFactor, [
          [0, `rgba(255, 255, 255, ${(0.105 * masterAlpha).toFixed(4)})`],
          [0.42, `rgba(244, 248, 255, ${(0.042 * masterAlpha).toFixed(4)})`],
          [0.76, `rgba(232, 238, 248, ${(0.008 * masterAlpha).toFixed(4)})`],
          [1, 'rgba(232, 238, 248, 0)'],
        ]);

        // 3. 3 缕细微呼吸的丁达尔空气透射光丝
        const shafts = [
          { angle: -0.055, ry: 34, strength: 0.055, phase: 0.2 },
          { angle: 0.015, ry: 26, strength: 0.07, phase: 1.9 },
          { angle: 0.07, ry: 38, strength: 0.048, phase: 3.4 },
        ];
        for (const s of shafts) {
          const breath = prefersReducedMotion ? 1 : 0.78 + 0.22 * Math.sin(t * 0.55 + s.phase);
          ctx.save();
          ctx.rotate(s.angle);
          drawStretchedEllipseGlow(totalLen * 0.46, 0, totalLen * 0.52, s.ry * widthFactor, [
            [0, `rgba(255, 255, 255, ${(s.strength * breath * masterAlpha).toFixed(4)})`],
            [0.52, `rgba(242, 246, 255, ${(s.strength * 0.34 * breath * masterAlpha).toFixed(4)})`],
            [1, 'rgba(242, 246, 255, 0)'],
          ]);
          ctx.restore();
        }

        ctx.restore();

        // 4. 光束落点漫反射柔光池
        const poolRadius = Math.max(170, width * 0.23) * (st.dragging ? 0.88 : 1);
        const poolGrad = ctx.createRadialGradient(st.fx, st.fy, 0, st.fx, st.fy, poolRadius);
        poolGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.09 * masterAlpha).toFixed(4)})`);
        poolGrad.addColorStop(0.45, `rgba(240, 245, 255, ${(0.03 * masterAlpha).toFixed(4)})`);
        poolGrad.addColorStop(1, 'rgba(240, 245, 255, 0)');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.arc(st.fx, st.fy, poolRadius, 0, Math.PI * 2);
        ctx.fill();

        // 5. 54 颗「穿光显影」空气浮尘：暗处隐形，穿入光柱才闪烁显影
        const ux = Math.cos(theta);
        const uy = Math.sin(theta);
        const motes = dustRef.current;

        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.u += m.vx + Math.sin(t * 0.25 + m.phase) * 0.000045;
            m.v += m.vy + Math.cos(t * 0.2 + m.phase) * 0.000035;
            if (m.u < 0) m.u += 1;
            else if (m.u > 1) m.u -= 1;
            if (m.v < 0) m.v += 1;
            else if (m.v > 1) m.v -= 1;
          }

          const px = m.u * width;
          const py = m.v * height;
          const relX = px - srcX;
          const relY = py - srcY;
          const along = relX * ux + relY * uy;
          const perp = Math.abs(-relX * uy + relY * ux);
          const coneRadius = 58 + Math.max(0, along) * (st.dragging ? 0.21 : 0.28);

          const inShaft =
            along > 20 && along < totalLen
              ? Math.pow(Math.max(0, 1 - perp / coneRadius), 1.85)
              : 0;
          const inPool = Math.pow(Math.max(0, 1 - Math.hypot(px - st.fx, py - st.fy) / 220), 1.6) * 0.85;
          const visibility = Math.min(1, (inShaft + inPool) * alpha);

          if (visibility > 0.025) {
            const twinkle = prefersReducedMotion
              ? 0.8
              : 0.62 + 0.38 * Math.sin(t * m.twinkleSpeed + m.phase);
            const dustAlpha = visibility * twinkle * 0.78;
            if (visibility > 0.45) {
              ctx.beginPath();
              ctx.fillStyle = `rgba(255, 255, 255, ${(dustAlpha * 0.22).toFixed(4)})`;
              ctx.arc(px, py, m.size * 2.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.beginPath();
            ctx.fillStyle = `rgba(248, 251, 255, ${dustAlpha.toFixed(4)})`;
            ctx.arc(px, py, m.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 6. 点击定格/解冻瞬间微光涟漪（克制优雅，无弹窗文字）
      const activeRipples: Ripple[] = [];
      for (const rp of ripplesRef.current) {
        const age = (nowMs - rp.bornAt) / 650;
        if (age < 1) {
          const ease = 1 - Math.pow(1 - age, 3);
          const radius = 6 + ease * 38;
          const rAlpha = (1 - age) * 0.42;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(255, 255, 255, ${rAlpha.toFixed(4)})`;
          ctx.lineWidth = 1;
          ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          activeRipples.push(rp);
        }
      }
      ripplesRef.current = activeRipples;

      if (!prefersReducedMotion) {
        lightRafRef.current = requestAnimationFrame(renderFrame);
      } else {
        lightRafRef.current = null;
      }
    };

    resize();
    lightRafRef.current = requestAnimationFrame(renderFrame);

    const ro = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion) {
        renderFrame(performance.now());
      }
    });
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      if (lightRafRef.current !== null) {
        cancelAnimationFrame(lightRafRef.current);
        lightRafRef.current = null;
      }
    };
  }, [beamFocusRef, prefersReducedMotion]);

  // 触发减少动态效果时的单帧静态同步刷新
  useEffect(() => {
    if (!prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // ResizeObserver 或下一帧由主循环处理；此处通过轻量定时器触发一帧重绘
    const id = requestAnimationFrame(() => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { width, height } = sizeRef.current;
      if (!lampOn && width > 0 && height > 0) {
        ctx.clearRect(0, 0, width, height);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [lampOn, prefersReducedMotion]);

  // 主舞台无冲突三态指针控制：巡游 -> 鼠标随行 / 拖曳牵引 -> 点击空白处定格
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const toLocal = (clientX: number, clientY: number) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: clamp(clientX - rect.left, 0, rect.width),
        y: clamp(clientY - rect.top, 0, rect.height),
        width: rect.width,
        height: rect.height,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || isInteractiveTarget(e.target)) return;
      const st = lightStateRef.current;
      st.downTracking = true;
      st.dragging = false;
      st.downX = e.clientX;
      st.downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = lightStateRef.current;
      const pos = toLocal(e.clientX, e.clientY);
      st.pointerActive = true;
      st.pointerX = pos.x;
      st.pointerY = pos.y;

      if (st.downTracking && Math.hypot(e.clientX - st.downX, e.clientY - st.downY) > 7) {
        st.dragging = true;
        st.pinned = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = lightStateRef.current;
      const wasDown = st.downTracking;
      const wasDrag = st.dragging;
      st.downTracking = false;
      st.dragging = false;

      if (!wasDown || wasDrag || isInteractiveTarget(e.target)) return;
      const selected = window.getSelection()?.toString().trim();
      if (selected) return;

      const pos = toLocal(e.clientX, e.clientY);
      if (pos.width <= 0 || pos.height <= 0) return;

      if (!st.pinned) {
        st.pinned = true;
        st.pinXNorm = pos.x / pos.width;
        st.pinYNorm = pos.y / pos.height;
        ripplesRef.current.push({ x: pos.x, y: pos.y, bornAt: performance.now() });
      } else {
        st.pinned = false;
        ripplesRef.current.push({ x: pos.x, y: pos.y, bornAt: performance.now() });
      }
    };

    const onPointerLeave = () => {
      const st = lightStateRef.current;
      st.pointerActive = false;
      st.dragging = false;
      st.downTracking = false;
    };

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointerleave', onPointerLeave);
    return () => {
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [stageRef]);

  // 合成老式台灯「咔哒」机械声
  const playLampClick = useCallback((turningOn: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!sfxCtxRef.current) {
        sfxCtxRef.current = new AudioCtx();
      }
      const ctx = sfxCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const dur = 0.018;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        const env = Math.exp((-i / bufSize) * 6.5);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = turningOn ? 2450 : 1750;
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(turningOn ? 3200 : 2200, now + 0.011);
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.setValueAtTime(0.032, now + 0.011);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now + 0.011);
      osc.stop(now + 0.026);
    } catch {
      // 忽略浏览器音频权限限制
    }
  }, []);

  const paintCord = useCallback(
    (stretch: number, sway: number) => {
      const tipX = 32 + sway;
      const tipY = baseCordLen + stretch;
      const ctrlX = 32 + sway * 0.42;
      const ctrlY = tipY * 0.52;

      if (cordPathRef.current) {
        cordPathRef.current.setAttribute(
          'd',
          `M 32 0 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${tipX.toFixed(2)} ${tipY.toFixed(2)}`
        );
      }
      if (cordWeightRef.current) {
        const tiltDeg = clamp(-sway * 0.65, -18, 18);
        cordWeightRef.current.setAttribute(
          'transform',
          `translate(${tipX.toFixed(2)}, ${tipY.toFixed(2)}) rotate(${tiltDeg.toFixed(2)})`
        );
      }
    },
    [baseCordLen]
  );

  useEffect(() => {
    paintCord(cordPhysicsRef.current.stretch, cordPhysicsRef.current.sway);
  }, [paintCord]);

  const startCordSpringLoop = useCallback(() => {
    if (prefersReducedMotion) {
      cordPhysicsRef.current.stretch = 0;
      cordPhysicsRef.current.sway = 0;
      cordPhysicsRef.current.velY = 0;
      cordPhysicsRef.current.velX = 0;
      paintCord(0, 0);
      return;
    }

    if (cordRafRef.current !== null) return;

    const tick = () => {
      const p = cordPhysicsRef.current;
      if (p.dragging) {
        paintCord(p.stretch, p.sway);
        cordRafRef.current = requestAnimationFrame(tick);
        return;
      }

      const accY = -0.22 * p.stretch;
      p.velY = (p.velY + accY) * 0.78;
      p.stretch += p.velY;

      const accX = -0.09 * p.sway;
      p.velX = (p.velX + accX) * 0.91;
      p.sway += p.velX;

      paintCord(p.stretch, p.sway);

      if (
        Math.abs(p.stretch) < 0.08 &&
        Math.abs(p.velY) < 0.08 &&
        Math.abs(p.sway) < 0.08 &&
        Math.abs(p.velX) < 0.08
      ) {
        p.stretch = 0;
        p.sway = 0;
        p.velY = 0;
        p.velX = 0;
        paintCord(0, 0);
        cordRafRef.current = null;
        return;
      }

      cordRafRef.current = requestAnimationFrame(tick);
    };

    cordRafRef.current = requestAnimationFrame(tick);
  }, [paintCord, prefersReducedMotion]);

  const triggerSwitch = useCallback(() => {
    playLampClick(!lampOn);
    onToggleLamp();
  }, [lampOn, onToggleLamp, playLampClick]);

  const handleCordPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const p = cordPhysicsRef.current;
    p.dragging = true;
    p.triggered = false;
    p.moved = false;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.velY = 0;
    p.velX = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    startCordSpringLoop();
  };

  const handleCordPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = cordPhysicsRef.current;
    if (!p.dragging) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (Math.hypot(dx, dy) > 5) p.moved = true;

    p.stretch = clamp(dy, 0, MAX_STRETCH_PX);
    p.sway = clamp(dx * 0.45, -MAX_SWAY_PX, MAX_SWAY_PX);

    if (!p.triggered && p.stretch >= PULL_TRIGGER_PX) {
      p.triggered = true;
      triggerSwitch();
    }
  };

  const handleCordPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = cordPhysicsRef.current;
    if (!p.dragging) return;
    p.dragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!p.moved && !p.triggered) {
      p.velY = 12;
      p.velX = 1.8;
      triggerSwitch();
    }
    startCordSpringLoop();
  };

  const handleCordKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const p = cordPhysicsRef.current;
      p.velY = 11.5;
      p.velX = 1.6;
      triggerSwitch();
      startCordSpringLoop();
    }
  };

  return (
    <>
      {/* 1. 全舞台丁达尔空气光柱 + 穿光显影浮尘 Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
        aria-hidden="true"
      />

      {/* 2. 右上角保留物理弹簧拉绳「拉灯」（带 data-no-light-pin 防止触发光束定格） */}
      <div
        data-no-light-pin="true"
        role="switch"
        tabIndex={0}
        aria-checked={lampOn}
        aria-label={lampOn ? '拉绳关闭光线进入盲听模式' : '拉绳唤醒丁达尔光柱'}
        title={lampOn ? '下拉或点击熄灯盲听' : '下拉或点击开灯'}
        onPointerDown={handleCordPointerDown}
        onPointerMove={handleCordPointerMove}
        onPointerUp={handleCordPointerEnd}
        onPointerCancel={handleCordPointerEnd}
        onKeyDown={handleCordKeyDown}
        className="group absolute right-5 top-0 z-20 cursor-grab touch-none select-none focus:outline-none active:cursor-grabbing sm:right-8 lg:right-10"
      >
        <svg
          width="64"
          height="168"
          viewBox="0 0 64 168"
          className="overflow-visible"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="2"
            r="2"
            fill={lampOn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.22)'}
          />

          <path
            ref={cordPathRef}
            d={`M 32 0 Q 32 ${baseCordLen * 0.52} 32 ${baseCordLen}`}
            fill="none"
            stroke={lampOn ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.24)'}
            strokeWidth="1"
            strokeLinecap="round"
          />

          <g ref={cordWeightRef} transform={`translate(32, ${baseCordLen})`}>
            <circle cx="0" cy="8" r="22" fill="transparent" />
            <circle
              cx="0"
              cy="1"
              r="2.1"
              fill="none"
              stroke={lampOn ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.34)'}
              strokeWidth="1"
            />
            <rect
              x="-3"
              y="3.5"
              width="6"
              height="12.5"
              rx="3"
              fill={lampOn ? '#E4E8F0' : '#4C525F'}
              stroke={lampOn ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.32)'}
              strokeWidth="0.9"
              className="transition-colors duration-300 group-hover:fill-white group-focus-visible:stroke-white"
            />
          </g>
        </svg>
      </div>
    </>
  );
}
