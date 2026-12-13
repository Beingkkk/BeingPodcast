import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import type React from 'react';
import { useCallback } from 'react';

interface MagneticSurfaceProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}

/**
 * 极克制的桌面端实体按键微磁吸容器（±2.5--3px）：
 * 仅在非触控、非减弱动效下生效，赋予主操作胶囊高定音响实体键的阻尼回弹感。
 */
export function MagneticSurface({
  children,
  strength = 2.6,
  className = 'inline-flex',
}: MagneticSurfaceProps) {
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 24, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 320, damping: 24, mass: 0.4 });

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduced || e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      x.set(nx * strength * 2);
      y.set(ny * strength * 2);
    },
    [reduced, strength, x, y]
  );

  const handleLeave = useCallback(() => {
    x.set(0);
    y.set(0);
  }, [x, y]);

  return (
    <motion.div
      style={reduced ? undefined : { x: sx, y: sy }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={className}
    >
      {children}
    </motion.div>
  );
}
