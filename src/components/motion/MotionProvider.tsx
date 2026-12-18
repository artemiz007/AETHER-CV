"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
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
