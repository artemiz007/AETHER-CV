"use client";

import { useEffect, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useAppReducedMotion } from "@/components/motion/MotionProvider";
import { SPATIAL } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

/**
 * Tracks the pointer across the viewport as two sprung values in -1…1.
 * Stays at rest for touch/coarse pointers and when reduced motion is set.
 * Listeners are attached only inside the effect, so SSR output is static.
 */
export function usePointerParallax() {
  // OS reduce, the Motion switch or a low-end device all park the backdrop at rest.
  const reduceMotion = useAppReducedMotion();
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
 * SpatialStage — a perspective room behind its content.
 *
 * Stacking contract:
 *   .spatial-stage      position: relative; isolation: isolate  (own stacking context)
 *     .spatial-backdrop   z-index: 0, pointer-events: none, aria-hidden
 *       .spatial-rotor      one shared vanishing point; leans with the pointer
 *         .spatial-layer-aura     glowing light planes (far, z = -320px)
 *         .spatial-layer-beams    diagonal light shafts (z = -180px)
 *         .spatial-layer-grid     a floor grid laid flat in the room (z = -70px)
 *         .spatial-layer-shards   small glass planes floating in front of the grid (z = +36px)
 *     .spatial-content    z-index: 1, position: relative
 *
 * Only the backdrop is part of the 3D room: the rotors/layers are decorative
 * and the content stays flat on top, so text, the resume sheet and form
 * fields are never resampled, and fixed overlays outside the stage keep
 * their own layers. Reduced motion leaves every layer at rest.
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
  const { aura, beams, grid, shards } = SPATIAL.depth;
  const { rotor, layerZ, spring } = SPATIAL;

  // The whole room leans a couple of degrees: pointer right → the far wall
  // swings left; pointer down → the floor tips up toward the viewer.
  const rotorY = useSpring(useTransform(x, [-1, 1], [-rotor.y, rotor.y]), spring);
  const rotorX = useSpring(useTransform(y, [-1, 1], [rotor.x, -rotor.x]), spring);

  // Far planes drift with the pointer; the grid drifts against it; the shards
  // (closest to the viewer) travel furthest, which sells the depth ordering.
  const auraX = useTransform(x, [-1, 1], [-aura, aura]);
  const auraY = useTransform(y, [-1, 1], [-aura, aura]);
  const beamX = useTransform(x, [-1, 1], [-beams, beams]);
  const beamY = useTransform(y, [-1, 1], [-beams * 0.6, beams * 0.6]);
  const gridX = useTransform(x, [-1, 1], [grid, -grid]);
  const gridY = useTransform(y, [-1, 1], [grid * 0.7, -grid * 0.7]);
  const shardX = useTransform(x, [-1, 1], [-shards, shards]);
  const shardY = useTransform(y, [-1, 1], [-shards * 0.8, shards * 0.8]);

  return (
    <div className={cn("spatial-stage", className)}>
      <div className="spatial-backdrop" style={{ perspective }} aria-hidden="true">
        <motion.div className="spatial-rotor" style={{ rotateX: rotorX, rotateY: rotorY }}>
          <motion.div
            className="spatial-layer spatial-layer-aura"
            style={{ x: auraX, y: auraY, z: layerZ.aura }}
          />
          <motion.div
            className="spatial-layer spatial-layer-beams"
            style={{ x: beamX, y: beamY, z: layerZ.beams }}
          />
          {/* rotateX lays the grid flat in the room; it is composed with the pointer
              parallax in the same transform by Framer (translate → rotate). */}
          <motion.div
            className="spatial-layer spatial-layer-grid"
            style={{ x: gridX, y: gridY, z: layerZ.grid, rotateX: 74 }}
          />
          <motion.div
            className="spatial-layer spatial-layer-shards"
            style={{ x: shardX, y: shardY, z: layerZ.shards }}
          >
            <span className="spatial-shard spatial-shard-1" />
            <span className="spatial-shard spatial-shard-2" />
            <span className="spatial-shard spatial-shard-3" />
            <span className="spatial-shard spatial-shard-4" />
            <span className="spatial-shard spatial-shard-5" />
          </motion.div>
        </motion.div>
      </div>
      <div className={cn("spatial-content", contentClassName)}>{children}</div>
    </div>
  );
}
