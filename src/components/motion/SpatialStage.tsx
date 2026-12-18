"use client";

import { useEffect, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { SPATIAL } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

/**
 * Tracks the pointer across the viewport as two sprung values in -1…1.
 * Stays at rest for touch/coarse pointers and when reduced motion is set.
 * Listeners are attached only inside the effect, so SSR output is static.
 */
export function usePointerParallax() {
  const reduceMotion = useReducedMotion();
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const x = useSpring(targetX, SPATIAL.spring);
  const y = useSpring(targetY, SPATIAL.spring);

  useEffect(() => {
    if (reduceMotion) {
      targetX.set(0);
      targetY.set(0);
      return;
    }
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const flush = () => {
      frame = 0;
      targetX.set(nextX);
      targetY.set(nextY);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      nextX = (event.clientX / window.innerWidth) * 2 - 1;
      nextY = (event.clientY / window.innerHeight) * 2 - 1;
      if (frame === 0) frame = window.requestAnimationFrame(flush);
    };
    const rest = () => {
      targetX.set(0);
      targetY.set(0);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", rest);
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", rest);
      document.documentElement.removeEventListener("pointerleave", rest);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [reduceMotion, targetX, targetY]);

  return { x, y, reduceMotion: Boolean(reduceMotion) };
}

/**
 * SpatialStage — a perspective stage with a decorative, multi-layer parallax
 * backdrop (ambient aura, blueprint grid, light beams) behind its content.
 *
 * Stacking contract:
 *   .spatial-stage   position: relative; isolation: isolate  (own stacking context)
 *     .spatial-backdrop  z-index: 0, pointer-events: none, aria-hidden
 *     .spatial-content   z-index: 1, position: relative
 * Modals, toasts and the intro live outside this stage and keep their own
 * fixed z-index layers, so nothing here can ever cover a dialog or a field.
 *
 * The content is rendered flat on top; only the backdrop layers move a few
 * pixels with the pointer, so text and the resume sheet never blur or shift.
 */
export function SpatialStage({
  children,
  className,
  contentClassName,
  perspective = SPATIAL.perspective,
}: {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Stage perspective in px (1200–1600). */
  perspective?: number;
}) {
  const { x, y } = usePointerParallax();
  const { aura, beams, grid } = SPATIAL.depth;

  // Far layers drift with the pointer; the grid drifts against it for depth.
  const auraX = useTransform(x, [-1, 1], [-aura, aura]);
  const auraY = useTransform(y, [-1, 1], [-aura, aura]);
  const beamX = useTransform(x, [-1, 1], [-beams, beams]);
  const beamY = useTransform(y, [-1, 1], [-beams * 0.6, beams * 0.6]);
  const gridX = useTransform(x, [-1, 1], [grid, -grid]);
  const gridY = useTransform(y, [-1, 1], [grid * 0.7, -grid * 0.7]);

  return (
    <div className={cn("spatial-stage", className)}>
      <div className="spatial-backdrop" style={{ perspective }} aria-hidden="true">
        <motion.div className="spatial-layer spatial-layer-aura" style={{ x: auraX, y: auraY }} />
        <motion.div className="spatial-layer spatial-layer-grid" style={{ x: gridX, y: gridY }} />
        <motion.div className="spatial-layer spatial-layer-beams" style={{ x: beamX, y: beamY }} />
      </div>
      <div className={cn("spatial-content", contentClassName)}>{children}</div>
    </div>
  );
}
