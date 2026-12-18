"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { useAppReducedMotion } from "@/components/motion/MotionProvider";
import { DEPTH, TILT } from "@/lib/motion/motion-tokens";
import { clamp, cn } from "@/lib/utils";

const TILT_SPRING = TILT.spring;
const LIFT_SPRING = TILT.liftSpring;
const GLARE_SPRING = TILT.glareSpring;

/**
 * TiltCard3D — a wrapper that gives a card pointer-tracking rotation in 3D
 * space, a translateZ lift toward the viewer, a cast shadow that grows with
 * the lift, and an optional specular glare that follows the cursor.
 *
 * Guardrails:
 * - Rotation is clamped to ±TILT.maxTiltDeg (10°) even if a larger `maxTilt`
 *   is requested, so text inside never shears into unreadable angles.
 * - Disabled entirely when the visitor prefers reduced motion, on touch and
 *   coarse pointers, or when `disabled` is set. Until a fine pointer is
 *   detected (i.e. during SSR and first paint) the wrapper renders flat.
 * - Only `transform` and `opacity` animate; `will-change` is set on pointer
 *   enter and cleared on leave so idle cards do not hold compositor layers.
 * - Wrap cards/buttons with it; never wrap inputs, the resume sheet, or the
 *   body of an open accordion (EditorPane passes `disabled` while open).
 */
export function TiltCard3D({
  children,
  className,
  maxTilt = TILT.maxTiltDeg,
  perspective = DEPTH.perspective.card,
  glare = false,
  lift = TILT.hoverScale,
  liftZ = TILT.liftZ,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  /** Requested tilt in degrees; clamped to TILT.maxTiltDeg (10°). */
  maxTilt?: number;
  /** Transform perspective in px. */
  perspective?: number;
  /** Show a specular highlight that tracks the pointer. */
  glare?: boolean;
  /** Scale applied while hovering (set 1 to disable the scale lift). */
  lift?: number;
  /** TranslateZ lift in px while hovering (set 0 to stay on the deck). */
  liftZ?: number;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // OS reduce, the Motion switch or a low-end device all switch the tilt off.
  const reduceMotion = useAppReducedMotion();
  const [finePointer, setFinePointer] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Normalised pointer position over the card: -1 (left/top) … 1 (right/bottom).
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  // 0 (resting on the deck) … 1 (lifted toward the viewer).
  const liftProgress = useSpring(0, LIFT_SPRING);

  const limit = Math.min(Math.abs(maxTilt), TILT.maxTiltDeg);
  // Pointer right → tilt the right edge away; pointer down → tilt the bottom away.
  const rotateY = useSpring(useTransform(pointerX, [-1, 1], [-limit, limit]), TILT_SPRING);
  const rotateX = useSpring(useTransform(pointerY, [-1, 1], [limit, -limit]), TILT_SPRING);
  const z = useTransform(liftProgress, [0, 1], [0, liftZ]);
  const scale = useTransform(liftProgress, [0, 1], [1, lift]);
  const shadowOpacity = useTransform(liftProgress, [0, 1], [0, 0.85]);
  const edgeOpacity = useTransform(liftProgress, [0, 1], [0, 1]);

  const glareX = useTransform(pointerX, [-1, 1], [14, 86]);
  const glareY = useTransform(pointerY, [-1, 1], [14, 86]);
  const glareOpacity = useSpring(0, GLARE_SPRING);
  const glareBackground = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.26), rgba(var(--accent-rgb), 0.16) 38%, transparent 66%)`;
  // A narrow specular band that tracks the pointer across the card face.
  const sheenStart = useTransform(pointerX, [-1, 1], [-34, 22]);
  const sheenPeak = useTransform(pointerX, [-1, 1], [16, 76]);
  const sheenEnd = useTransform(pointerX, [-1, 1], [66, 126]);
  const sheenBackground = useMotionTemplate`linear-gradient(112deg, transparent ${sheenStart}%, rgba(255, 255, 255, 0.18) ${sheenPeak}%, transparent ${sheenEnd}%)`;

  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFinePointer(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const interactive = finePointer && !reduceMotion && !disabled;

  // Leaving the interactive state (pointer type change, reduced motion toggle,
  // or the card becoming disabled e.g. an accordion opening) must also drop
  // the lift, otherwise the card stays floating at its last hover depth.
  useEffect(() => {
    if (!interactive) {
      pointerX.set(0);
      pointerY.set(0);
      liftProgress.set(0);
      glareOpacity.set(0);
      if (ref.current) ref.current.style.willChange = "";
    }
  }, [interactive, pointerX, pointerY, liftProgress, glareOpacity]);

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || event.pointerType === "touch") return;
    if (ref.current) ref.current.style.willChange = "transform";
    setHovered(true);
    liftProgress.set(1);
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
    liftProgress.set(0);
    glareOpacity.set(0);
    setHovered(false);
    if (ref.current) ref.current.style.willChange = "";
  };

  return (
    <motion.div
      ref={ref}
      className={cn("tilt-card", hovered && interactive && "is-tilted", className)}
      style={{ rotateX, rotateY, z, scale, transformPerspective: perspective }}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <motion.span
        className="tilt-shadow"
        style={{ opacity: shadowOpacity }}
        aria-hidden="true"
      />
      {children}
      {glare ? (
        <>
          <motion.span
            className="tilt-sheen"
            style={{ opacity: glareOpacity, background: sheenBackground }}
            aria-hidden="true"
          />
          <motion.span
            className="tilt-glare"
            style={{ opacity: glareOpacity, background: glareBackground }}
            aria-hidden="true"
          />
        </>
      ) : null}
      <motion.span className="tilt-edge" style={{ opacity: edgeOpacity }} aria-hidden="true" />
    </motion.div>
  );
}
