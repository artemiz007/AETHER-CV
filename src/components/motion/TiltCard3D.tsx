"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { TILT } from "@/lib/motion/motion-tokens";
import { clamp, cn } from "@/lib/utils";

const TILT_SPRING = TILT.spring;
const GLARE_SPRING = TILT.glareSpring;

/**
 * TiltCard3D — a wrapper that gives a card a few degrees of pointer-tracking
 * tilt in 3D space, with an optional specular glare that follows the cursor.
 *
 * Guardrails:
 * - Rotation is clamped to ±TILT.maxTiltDeg (5°) even if a larger `maxTilt` is
 *   requested, so text inside never shears into unreadable angles.
 * - Disabled entirely when the visitor prefers reduced motion, on touch and
 *   coarse pointers, or when `disabled` is set. Until a fine pointer is
 *   detected (i.e. during SSR and first paint) the wrapper renders flat.
 * - Only `transform` is animated; `will-change` is set on pointer enter and
 *   cleared on leave so idle cards do not hold compositor layers.
 * - Wrap buttons/cards with it; never wrap inputs or the resume sheet.
 */
export function TiltCard3D({
  children,
  className,
  maxTilt = TILT.maxTiltDeg,
  perspective = TILT.perspective,
  glare = false,
  lift = TILT.hoverScale,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  /** Requested tilt in degrees; clamped to TILT.maxTiltDeg (5°). */
  maxTilt?: number;
  /** Transform perspective in px. */
  perspective?: number;
  /** Show a specular highlight that tracks the pointer. */
  glare?: boolean;
  /** Scale applied while hovering (set 1 to disable the lift). */
  lift?: number;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  // Normalised pointer position over the card: -1 (left/top) … 1 (right/bottom).
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const limit = Math.min(Math.abs(maxTilt), TILT.maxTiltDeg);
  // Pointer right → tilt the right edge away; pointer down → tilt the bottom away.
  const rotateY = useSpring(useTransform(pointerX, [-1, 1], [-limit, limit]), TILT_SPRING);
  const rotateX = useSpring(useTransform(pointerY, [-1, 1], [limit, -limit]), TILT_SPRING);

  const glareX = useTransform(pointerX, [-1, 1], [18, 82]);
  const glareY = useTransform(pointerY, [-1, 1], [18, 82]);
  const glareOpacity = useSpring(0, GLARE_SPRING);
  const glareBackground = useMotionTemplate`radial-gradient(260px circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.2), rgba(56, 189, 248, 0.09) 36%, transparent 64%)`;

  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFinePointer(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const interactive = finePointer && !reduceMotion && !disabled;

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || event.pointerType === "touch") return;
    if (ref.current) ref.current.style.willChange = "transform";
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || event.pointerType === "touch") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerX.set(clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1));
    pointerY.set(clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1));
    if (glare) glareOpacity.set(1);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
    glareOpacity.set(0);
    if (ref.current) ref.current.style.willChange = "";
  };

  return (
    <motion.div
      ref={ref}
      className={cn("tilt-card", className)}
      style={{ rotateX, rotateY, transformPerspective: perspective }}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      whileHover={interactive ? { scale: lift } : undefined}
      whileTap={interactive ? { scale: TILT.tapScale } : undefined}
      transition={TILT_SPRING}
    >
      {children}
      {glare ? (
        <motion.span
          className="tilt-glare"
          style={{ opacity: glareOpacity, background: glareBackground }}
          aria-hidden="true"
        />
      ) : null}
    </motion.div>
  );
}
