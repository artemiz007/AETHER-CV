"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { isLowEndDevice, resolveReducedMotion } from "@/lib/motion/motionPref";
import { useResumeStore } from "@/store/useResumeStore";
import type { SectionId } from "@/types/resume";

/**
 * Studio-level motion state.
 *
 * - `activeSection` is the resume section the visitor is currently working on
 *   in the editor. The live preview highlights the matching section and
 *   gently scrolls it into view, without moving focus or stealing keystrokes.
 * - `setActiveSection` is a stable setter so callers can put it in effect deps.
 */
export interface StudioMotionState {
  activeSection: SectionId | null;
  setActiveSection: (section: SectionId | null) => void;
}

const StudioMotionContext = createContext<StudioMotionState>({
  activeSection: null,
  setActiveSection: () => undefined,
});

export function MotionProvider({ children }: { children: ReactNode }) {
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);

  const value = useMemo<StudioMotionState>(
    () => ({ activeSection, setActiveSection }),
    [activeSection],
  );

  return <StudioMotionContext.Provider value={value}>{children}</StudioMotionContext.Provider>;
}

/**
 * Read or drive the studio-level motion state. Safe to call outside a
 * provider (returns a no-op setter), which keeps server-rendered views and
 * isolated tests working.
 */
export function useStudioMotion(): StudioMotionState {
  return useContext(StudioMotionContext);
}

/**
 * The app-wide reduced-motion flag. It combines three inputs:
 *   1. the OS "prefers-reduced-motion: reduce" setting (always wins),
 *   2. the stored Motion switch choice ("full" | "reduced" | "auto"),
 *   3. "auto": a low-end device heuristic (few cores, ≤4 GB RAM, Save-Data).
 *
 * Returns `false` on the server and on the very first client render so the
 * hydrated markup always matches the server (no attribute flicker); the real
 * value lands right after mount. Use this instead of Framer's
 * `useReducedMotion()` anywhere a decision depends on motion, so the switch
 * in the top bar takes effect without an OS change. MotionConfig in
 * ResumeStudio is driven by the same flag.
 */
export function useAppReducedMotion(): boolean {
  const system = useReducedMotion() === true;
  const pref = useResumeStore((state) => state.motionPref);
  const [mounted, setMounted] = useState(false);
  const [lowEnd, setLowEnd] = useState(false);

  useEffect(() => {
    setLowEnd(isLowEndDevice());
    setMounted(true);
  }, []);

  if (!mounted) return false;
  return resolveReducedMotion(pref, { system, lowEnd });
}

/**
 * True only when the operating system itself asks for reduced motion. The
 * Motion switch uses this to lock its Full key: an OS accessibility request
 * cannot be overridden from inside the page. Same post-mount guard as
 * `useAppReducedMotion` so server and client markup match.
 */
export function useSystemReducedMotion(): boolean {
  const system = useReducedMotion() === true;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted && system;
}
