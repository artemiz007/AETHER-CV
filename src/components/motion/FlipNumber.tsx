"use client";

import { AnimatePresence, motion } from "framer-motion";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

/**
 * FlipNumber — a split-flap read-out for telemetry values.
 *
 * When `value` changes, the old line tips away around its bottom edge while
 * the new one drops in from above (rotateX on a small perspective). Both lines
 * sit in the same CSS grid cell, so the slot keeps its size and the layout
 * never jumps; the exiting line is popped out of the grid flow by
 * AnimatePresence `popLayout`. Reduced motion strips the flip and leaves a
 * quick crossfade.
 */
export function FlipNumber({
  value,
  className,
}: {
  value: string | number;
  className?: string;
}) {
  return (
    <span className={cn("flip-value", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          className="flip-value-item"
          initial={{ opacity: 0, rotateX: -78, y: 6 }}
          animate={{
            opacity: 1,
            rotateX: 0,
            y: 0,
            transition: { ...SPRINGS.snappy, opacity: { duration: 0.16, ease: "easeOut" } },
          }}
          exit={{ opacity: 0, rotateX: 72, y: -6, transition: { duration: 0.14, ease: "easeIn" } }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
