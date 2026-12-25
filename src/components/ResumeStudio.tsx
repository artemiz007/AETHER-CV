"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MotionConfig, motion, useAnimationControls } from "framer-motion";
import { Eye, PenLine, ShieldCheck } from "lucide-react";
import { CanvasPane } from "@/components/canvas/CanvasPane";
import { PrintResume } from "@/components/canvas/PrintResume";
import { EditorPane, type EditorTab } from "@/components/editor/EditorPane";
import { EnhanceModal } from "@/components/editor/EnhanceModal";
import { ImportPreviewModal } from "@/components/editor/ImportPreviewModal";
import {
  MotionProvider,
  useAppReducedMotion,
  useSystemReducedMotion,
} from "@/components/motion/MotionProvider";
import { SpatialStage } from "@/components/motion/SpatialStage";
import { StudioTransition } from "@/components/motion/StudioTransition";
import { TopBar } from "@/components/TopBar";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { AboutDialog } from "@/components/ui/AboutDialog";
import { BootScreen } from "@/components/ui/BootScreen";
import {
  CommandPalette,
  ShortcutsDialog,
  type PaletteAction,
  type ShortcutGroup,
} from "@/components/ui/CommandPalette";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { OnboardingTour } from "@/components/ui/OnboardingTour";
import { OnboardingWizard, type OnboardingStep } from "@/components/ui/OnboardingWizard";
import { PaneResizer } from "@/components/ui/PaneResizer";
import { SharePreview } from "@/components/ui/SharePreview";
import { Toast } from "@/components/ui/Toast";
import { analyzeResume } from "@/lib/atsAnalyzer";
import {
  APP_ACCENT_META,
  APP_THEME_META,
  appThemeColor,
  type AppAccentId,
  type AppThemeMode,
} from "@/lib/appTheme";
import { BOOT_HOLD_MS, BOOT_HYDRATE_FAILSAFE_MS } from "@/lib/boot-timing";
import { DENSITY_OPTIONS, PAPER_OPTIONS, THEME_OPTIONS, VIEW_OPTIONS } from "@/lib/design";
import { copyToClipboard } from "@/lib/download";
import { exportDocxResume, exportJsonBackup } from "@/lib/exportResume";
import { importResumeFile, importResumeText } from "@/lib/importResume";
import { markIntroSeen, shouldShowIntro } from "@/lib/introPref";
import { markTourSeen, shouldShowTour } from "@/lib/tourPref";
import { isBackupDue, readBackupPrefs } from "@/lib/backupPrefs";
import { resumeToPlainText } from "@/lib/plainText";
import { decodeShareSnapshot } from "@/lib/shareLink";
import { requestFitPages } from "@/lib/studioEvents";
import {
  DEFAULT_EDITOR_WIDTH,
  readEditorSide,
  readEditorWidth,
  writeEditorSide,
  writeEditorWidth,
  type EditorSide,
} from "@/lib/layoutPrefs";
import { countWords, getAllBullets } from "@/lib/resumeDisplay";
import type { ImportSource, ParsedResume } from "@/lib/resumeTextParser";
import {
  APP_MOTION_META,
  isLowEndDevice,
  readStoredMotionPref,
  resolveReducedMotion,
  systemPrefersReducedMotion,
} from "@/lib/motion/motionPref";
import { DURATIONS, EASINGS, SPATIAL, SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type {
  EnhanceRequest,
  ResumeData,
  ResumeSnapshot,
  SectionId,
  ToastMessage,
  ToastTone,
} from "@/types/resume";

const SPRING = SPRINGS.studio;

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Studio",
    items: [
      { keys: "Ctrl / ⌘ + K", label: "Open or close the command palette" },
      { keys: "Shift + ?", label: "Show the keyboard shortcut list" },
      { keys: "Alt + 1 … 4", label: "Switch editor tabs: Content, Style, ATS, Tools" },
      { keys: "Alt + L", label: "Switch to the next resume layout" },
      { keys: "Alt + T", label: "Toggle the app theme (Light / Black)" },
      { keys: "Alt + M", label: "Toggle Full / Reduced motion (locked off when the OS asks for reduced motion)" },
      { keys: "Ctrl / ⌘ + Z", label: "Undo the last edit" },
      { keys: "Ctrl / ⌘ + Shift + Z", label: "Redo the undone edit" },
      { keys: "Alt + ↑ / ↓", label: "Move the active section up or down (Content tab)" },
    ],
  },
  {
    title: "Dialogs and palette",
    items: [
      { keys: "Esc", label: "Close the open dialog, palette, or onboarding wizard" },
      { keys: "Tab / Shift + Tab", label: "Move between controls inside a dialog" },
      { keys: "↑ / ↓", label: "Move through palette results" },
      { keys: "Enter", label: "Run the highlighted palette command" },
    ],
  },
  {
    title: "Editor tabs",
    items: [
      { keys: "← / →", label: "Move between tabs while a tab has focus" },
      { keys: "Home / End", label: "Jump to the first or last tab" },
    ],
  },
];

// The boot hold (BOOT_HOLD_MS, src/lib/boot-timing.ts) is the minimum time the curtain stays up so its
// staggered steps can be read and the loading bar can reach 100%; skipped for reduced motion.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function computeCompletion(data: ResumeData): number {
  let earned = 0;
  let total = 0;
  const check = (ok: boolean, weight = 1) => {
    total += weight;
    if (ok) earned += weight;
  };
  const bullets = getAllBullets(data).filter((bullet) => bullet.text.trim().length > 0);

  check(data.profile.fullName.trim().length > 0, 1.5);
  check(data.profile.headline.trim().length > 0);
  check(EMAIL_RE.test(data.profile.email.trim()));
  check(data.profile.phone.trim().length > 0);
  check(data.profile.location.trim().length > 0);
  check(
    data.profile.website.trim().length > 0 ||
      data.profile.linkedin.trim().length > 0 ||
      data.profile.profiles.some((link) => link.url.trim().length > 0),
  );
  check(countWords(data.profile.summary) >= 25, 1.5);
  check(data.experience.length > 0, 1.5);
  check(data.experience.some((exp) => exp.bullets.length >= 2));
  check(bullets.some((bullet) => /\d/.test(bullet.text)), 1.5);
  check(bullets.length >= 3);
  check(data.education.length > 0);
  check(data.skills.length >= 5);
  check(data.metrics.length >= 2);
  check(data.projects.length > 0);

  return Math.round((earned / total) * 100);
}

function Workspace() {
  const data = useResumeStore((state) => state.data);
  const design = useResumeStore((state) => state.design);
  const targetJD = useResumeStore((state) => state.targetJD);
  const coverLetter = useResumeStore((state) => state.coverLetter);
  const updateBullet = useResumeStore((state) => state.updateBullet);
  const clearAll = useResumeStore((state) => state.clearAll);
  const canUndo = useResumeStore((state) => state.past.length > 0);
  const canRedo = useResumeStore((state) => state.future.length > 0);

  const [editorTab, setEditorTab] = useState<EditorTab>("content");
  const themeMode = useResumeStore((state) => state.themeMode);
  const setThemeMode = useResumeStore((state) => state.setThemeMode);
  const appAccent = useResumeStore((state) => state.appAccent);
  const setAppAccent = useResumeStore((state) => state.setAppAccent);
  const variants = useResumeStore((state) => state.variants);
  const savedDrafts = useResumeStore((state) => state.snapshots);
  const [editorSide, setEditorSide] = useState<EditorSide>("left");
  // Editor column width in px. The preview takes the rest of the workspace grid.
  const [editorWidth, setEditorWidth] = useState<number>(DEFAULT_EDITOR_WIDTH);
  const [mobilePane, setMobilePane] = useState<"editor" | "preview" | "doctor">("editor");
  const [sectionFocus, setSectionFocus] = useState<SectionId | null>(null);
  const [enhanceRequest, setEnhanceRequest] = useState<EnhanceRequest | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    parsed: ParsedResume;
    fileName: string;
    source: ImportSource;
  } | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  // Read-only share link (#r=...): decoded from the URL hash, never from saved data.
  const [shareSnapshot, setShareSnapshot] = useState<ResumeSnapshot | null>(() =>
    typeof window !== "undefined" ? decodeShareSnapshot(window.location.hash) : null,
  );
  // Guided onboarding wizard: Welcome -> Template -> Typography -> Starter Data -> Editor.
  // First visit: it opens in the same render as the workspace (right after the boot curtain),
  // unless the legacy intro flag marks this browser as an existing visitor. Returning visitors
  // land straight on the editor; the brand mark or Template button reopens the wizard.
  const [wizard, setWizard] = useState<{ open: boolean; step: OnboardingStep }>(() => {
    if (typeof window === "undefined" || shareSnapshot) return { open: false, step: "welcome" };
    const state = useResumeStore.getState();
    const firstVisit = !state.onboardingCompleted && shouldShowIntro();
    return { open: firstVisit, step: "welcome" };
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Motion: OS reduce, the Motion switch (Full / Reduced) or the low-end device heuristic.
  // `reduceMotion` drives the hand-switch flip here; MotionConfig in ResumeStudio uses the same flag.
  const reduceMotion = useAppReducedMotion();
  const motionLocked = useSystemReducedMotion();
  const setMotionPref = useResumeStore((state) => state.setMotionPref);

  // Hand-switch mirror flip: the two pane wrappers are driven imperatively so the DOM (and with
  // it scroll position, focus and any open fields) is never remounted while the layout mirrors.
  const editorPanes = useAnimationControls();
  const canvasPanes = useAnimationControls();
  const flipTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (flipTimer.current !== null) window.clearTimeout(flipTimer.current);
    },
    [],
  );

  const report = useMemo(() => analyzeResume(data, targetJD), [data, targetJD]);
  const completion = useMemo(() => computeCompletion(data), [data]);

  const notify = useCallback((message: string, tone: ToastTone = "info") => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToast({ id, message, tone });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      tone === "error" ? 7000 : 4000,
    );
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  // Restore the left/right hand preference and the pane split after mount so server HTML and
  // first paint use the default layout.
  useEffect(() => {
    const saved = readEditorSide();
    if (saved !== "left") setEditorSide(saved);
    const savedWidth = readEditorWidth();
    if (savedWidth !== null) setEditorWidth(savedWidth);
  }, []);

  // The studio tour also opens on a first visit where onboarding is already done but the tour
  // was not seen (for example the visitor closed the tab during the tour earlier). Finishing or
  // skipping the onboarding wizard opens it as well.
  useEffect(() => {
    if (!wizard.open && !shareSnapshot && shouldShowTour()) setTourOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dialogs sit inside the workspace stacking context, so the tour layer would paint over them.
  // Close the tour as soon as a dialog opens (for example Import while the tour is still showing).
  useEffect(() => {
    if (!tourOpen) return;
    if (importPreview || aboutOpen || paletteOpen || shortcutsOpen || confirmClear || enhanceRequest) {
      setTourOpen(false);
      markTourSeen();
    }
  }, [tourOpen, importPreview, aboutOpen, paletteOpen, shortcutsOpen, confirmClear, enhanceRequest]);

  // Mirroring the workspace is a two-beat move: both panes first dip toward the side they are
  // heading to, the grid order swaps while they are invisible, then they glide in from where they
  // came. Only transform and opacity animate, so both panes stay crisp and keep their scroll
  // position and focus (the DOM is never remounted). Reduced motion swaps instantly.
  const handleEditorSideChange = useCallback(
    (side: EditorSide) => {
      if (flipTimer.current !== null) {
        window.clearTimeout(flipTimer.current);
        flipTimer.current = null;
      }
      writeEditorSide(side);
      notify(
        side === "right"
          ? "Right-handed layout: the editor moved to the right of the preview."
          : "Left-handed layout: the editor is back on the left of the preview.",
        "info",
      );

      if (reduceMotion || side === editorSide) {
        setEditorSide(side);
        return;
      }

      // +1 = the editor travels to the right, -1 = to the left.
      const dir = side === "right" ? 1 : -1;
      const dip = { duration: DURATIONS.quick - 0.04, ease: EASINGS.in };

      // Beat 1: slide a little toward the destination and fade out.
      void editorPanes.start({ opacity: 0, x: dir * 18, transition: dip });
      void canvasPanes.start({ opacity: 0, x: -dir * 18, transition: dip });

      flipTimer.current = window.setTimeout(() => {
        flipTimer.current = null;
        // Beat 2: swap the grid order while both panes are at opacity 0, then enter from the
        // opposite side so each pane reads as sliding across to its new home.
        setEditorSide(side);
        editorPanes.set({ x: -dir * 34 });
        canvasPanes.set({ x: dir * 34 });
        void editorPanes.start({ opacity: 1, x: 0, transition: SPRINGS.studio });
        void canvasPanes.start({ opacity: 1, x: 0, transition: { ...SPRINGS.studio, delay: 0.05 } });
      }, 130);
    },
    [editorSide, notify, reduceMotion, editorPanes, canvasPanes],
  );

  const handleEditorWidthCommit = useCallback((width: number) => {
    setEditorWidth(width);
    writeEditorWidth(width);
  }, []);

  const handleEditorWidthReset = useCallback(() => {
    setEditorWidth(DEFAULT_EDITOR_WIDTH);
    writeEditorWidth(DEFAULT_EDITOR_WIDTH);
    notify("Pane split reset to the default size.", "info");
  }, [notify]);

  const handleThemeModeChange = useCallback(
    (mode: AppThemeMode) => {
      setThemeMode(mode);
      const meta = APP_THEME_META[mode];
      notify(`${meta.label} theme on — ${meta.hint.charAt(0).toLowerCase()}${meta.hint.slice(1)}.`, "info");
    },
    [setThemeMode, notify],
  );

  const handleAppAccentChange = useCallback(
    (accent: AppAccentId) => {
      setAppAccent(accent);
      const meta = APP_ACCENT_META[accent];
      notify(`${meta.label} accent on — ${meta.hint.charAt(0).toLowerCase()}${meta.hint.slice(1)}.`, "info");
    },
    [setAppAccent, notify],
  );

  // Motion switch → pin an explicit choice ("reduced" or "full"); "auto" (the default) is never
  // written back, so a visitor who never touches the switch keeps following OS + hardware detection.
  const handleMotionReducedChange = useCallback(
    (reduced: boolean) => {
      setMotionPref(reduced ? "reduced" : "full");
      const meta = APP_MOTION_META[reduced ? "reduced" : "full"];
      notify(`${meta.label} motion on — ${meta.hint.charAt(0).toLowerCase()}${meta.hint.slice(1)}.`, "info");
    },
    [setMotionPref, notify],
  );

  const handleOpenAts = useCallback(() => {
    setEditorTab("ats");
    setMobilePane("doctor");
  }, []);

  const handleMobilePane = useCallback(
    (pane: "editor" | "preview" | "doctor") => {
      setMobilePane(pane);
      if (pane === "doctor") setEditorTab("ats");
      else if (pane === "editor" && editorTab === "ats") setEditorTab("content");
    },
    [editorTab],
  );

  const handleUndo = useCallback(() => {
    const store = useResumeStore.getState();
    if (store.past.length === 0) {
      notify("Nothing to undo yet.", "info");
      return;
    }
    store.undo();
    notify("Undid the last edit.", "info");
  }, [notify]);

  const handleRedo = useCallback(() => {
    const store = useResumeStore.getState();
    if (store.future.length === 0) return;
    store.redo();
    notify("Redid the last edit.", "info");
  }, [notify]);

  const handleConfirmClear = useCallback(() => {
    clearAll();
    setConfirmClear(false);
    setEnhanceRequest(null);
    setEditorTab("content");
    notify("Workspace reset. All resume content was cleared. Layout settings were kept.", "info");
  }, [clearAll, notify]);

  const handleApplyRewrite = useCallback(
    (experienceId: string, bulletId: string, text: string) => {
      updateBullet(experienceId, bulletId, text);
      notify("Bullet updated. The live preview and ATS score refreshed.", "success");
    },
    [updateBullet, notify],
  );

  const handleApplySplit = useCallback(
    (experienceId: string, bulletId: string, parts: string[]) => {
      useResumeStore.getState().splitBullet(experienceId, bulletId, parts);
      notify("Bullet split into two bullets. The live preview and ATS score refreshed.", "success");
    },
    [notify],
  );

  const handlePaletteExportJson = useCallback(() => {
    exportJsonBackup();
    notify("Resume exported as a JSON backup.", "success");
  }, [notify]);

  const handlePaletteExportDocx = useCallback(() => {
    exportDocxResume();
    notify("Word .docx resume downloaded.", "success");
  }, [notify]);

  const handleImportShared = useCallback(() => {
    if (!shareSnapshot) return;
    useResumeStore.getState().importSnapshot(shareSnapshot);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setShareSnapshot(null);
    setEditorTab("content");
    notify("Shared resume imported into your studio. Your saved variants and drafts were kept.", "success");
  }, [shareSnapshot, notify]);

  const handleExitShared = useCallback(() => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setShareSnapshot(null);
  }, []);

  const cycleLayout = useCallback(() => {
    const state = useResumeStore.getState();
    const order = VIEW_OPTIONS.map((option) => option.id);
    const index = order.indexOf(state.design.template);
    const next = order[(index + 1) % order.length];
    state.setDesign({ template: next });
    const label = VIEW_OPTIONS.find((option) => option.id === next)?.label ?? next;
    notify(`Layout switched to ${label}.`, "info");
  }, [notify]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleCloseTour = useCallback(() => {
    setTourOpen(false);
    markTourSeen();
  }, []);

  const handleWizardFinish = useCallback(() => {
    markIntroSeen();
    useResumeStore.getState().setOnboardingCompleted(true);
    setWizard({ open: false, step: "welcome" });
    notify("Studio ready — your template, font and paper choices are applied.", "success");
    if (!shareSnapshot && shouldShowTour()) setTourOpen(true);
  }, [notify, shareSnapshot]);

  const handleWizardSkip = useCallback(
    (reason: "skip" | "resume") => {
      markIntroSeen();
      const firstRun = !useResumeStore.getState().onboardingCompleted;
      useResumeStore.getState().setOnboardingCompleted(true);
      setWizard({ open: false, step: "welcome" });
      notify(
        reason === "resume" ? "Editing resumed." : "Onboarding skipped. You can reopen it from the brand mark or Template button.",
        "info",
      );
      if (firstRun && !shareSnapshot && shouldShowTour()) setTourOpen(true);
    },
    [notify, shareSnapshot],
  );

  const handleOpenWizard = useCallback((step: OnboardingStep = "welcome") => {
    setTourOpen(false);
    setWizard({ open: true, step });
  }, []);

  // Auto-backup: when enabled in Tools and a backup is due (7 days), download one on open.
  useEffect(() => {
    if (wizard.open || tourOpen || aboutOpen || shareSnapshot) return;
    if (!readBackupPrefs().auto || !isBackupDue()) return;
    const state = useResumeStore.getState();
    const profile = state.data.profile;
    const hasContent = Boolean(
      profile.fullName.trim() || profile.summary.trim() || state.data.experience.length || state.data.skills.length,
    );
    if (!hasContent) return;
    exportJsonBackup();
    notify("Auto-backup downloaded: a JSON copy of your resume.", "success");
  }, [wizard.open, tourOpen, aboutOpen, shareSnapshot, notify]);

  const handleOpenAbout = useCallback(() => {
    setAboutOpen(true);
  }, []);
  const handleReplayWelcome = useCallback(() => {
    setTourOpen(false);
    setWizard({ open: true, step: "welcome" });
  }, []);

  const handlePreviewImport = useCallback(
    (parsed: ParsedResume, fileName: string, source: ImportSource = "text") => {
      setImportPreview({ parsed, fileName, source });
    },
    [],
  );

  const handleWizardUpload = useCallback(
    async (file: File) => {
      await importResumeFile(file, { onPreviewImport: handlePreviewImport, onNotify: notify });
    },
    [handlePreviewImport, notify],
  );

  const handleWizardPaste = useCallback(
    (text: string) => {
      importResumeText(text, { onPreviewImport: handlePreviewImport, onNotify: notify });
    },
    [handlePreviewImport, notify],
  );

  const handleConfirmImport = useCallback(() => {
    if (!importPreview) return;
    const { parsed, fileName, source } = importPreview;
    const state = useResumeStore.getState();
    // Apply the extracted content and keep the visitor's layout settings. The old target job
    // description belonged to the previous resume (for example the sample CV), so drop it —
    // otherwise its keywords (payments, api, aws…) would be checked against the new CV.
    const hadTargetJob = state.targetJD.trim().length > 0;
    state.importSnapshot({ data: parsed.data, design: state.design, targetJD: "" });
    setImportPreview(null);
    setEditorTab("content");
    setMobilePane("editor");
    const roles = parsed.data.experience.length;
    const skills = parsed.data.skills.length;
    const name = parsed.data.profile.fullName.trim() || "Untitled resume";
    const notes = parsed.warnings.length > 0 ? " Check the import notes for what needs a review." : "";
    const via =
      source === "jsonresume"
        ? " (converted from JSON Resume)"
        : source === "linkedin"
          ? " (read from a LinkedIn PDF)"
          : "";
    const targetJobNote = hadTargetJob ? " The previous target job description was cleared." : "";
    notify(
      `Imported “${name}” from ${fileName}${via}: ${roles} role${roles === 1 ? "" : "s"}, ${skills} skill${skills === 1 ? "" : "s"}.${notes}${targetJobNote}`,
      "success",
    );
  }, [importPreview, notify]);

  // Shared link: follow #r=... changes (for example when the visitor pastes another link).
  useEffect(() => {
    const onHash = () => setShareSnapshot(decodeShareSnapshot(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Studio keyboard shortcuts. Typing in a field keeps every key for the field;
  // Ctrl/⌘+K still works from inputs so the palette is always one press away.
  useEffect(() => {
    const isTyping = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && !event.altKey && event.key.toLowerCase() === "k") {
        if (shareSnapshot || wizard.open) return;
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (shareSnapshot) return;
      // Undo / redo work everywhere in the studio, including while a field has focus, so the
      // controlled inputs never drift from the store.
      if (mod && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        const store = useResumeStore.getState();
        if (event.shiftKey) {
          if (store.future.length > 0) {
            store.redo();
            notify("Redid the last edit.", "info");
          }
        } else if (store.past.length > 0) {
          store.undo();
          notify("Undid the last edit.", "info");
        } else {
          notify("Nothing to undo yet.", "info");
        }
        return;
      }
      if (mod && !event.altKey && event.key.toLowerCase() === "y") {
        event.preventDefault();
        const store = useResumeStore.getState();
        if (store.future.length > 0) {
          store.redo();
          notify("Redid the last edit.", "info");
        }
        return;
      }
      if (wizard.open || tourOpen || aboutOpen || confirmClear || importPreview || paletteOpen || shortcutsOpen) return;
      // Alt + ↑ / ↓ moves the active Content-tab section in the reading order.
      if (event.altKey && !mod && editorTab === "content" && sectionFocus) {
        const dir = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (dir !== 0) {
          event.preventDefault();
          useResumeStore.getState().moveSection(sectionFocus, dir);
          return;
        }
      }
      if (isTyping(event.target)) return;
      if (!mod && !event.altKey && (event.key === "?" || (event.shiftKey && event.key === "/"))) {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (event.altKey && !mod) {
        const tabByCode: Record<string, EditorTab> = {
          Digit1: "content",
          Digit2: "style",
          Digit3: "ats",
          Digit4: "tools",
        };
        const tab = tabByCode[event.code];
        if (tab) {
          event.preventDefault();
          setEditorTab(tab);
          setMobilePane(tab === "ats" ? "doctor" : "editor");
          return;
        }
        if (event.code === "KeyL") {
          event.preventDefault();
          cycleLayout();
          return;
        }
        if (event.code === "KeyT") {
          event.preventDefault();
          handleThemeModeChange(useResumeStore.getState().themeMode === "light" ? "black" : "light");
          return;
        }
        if (event.code === "KeyM") {
          event.preventDefault();
          if (!motionLocked) handleMotionReducedChange(!reduceMotion);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    shareSnapshot,
    wizard.open,
    aboutOpen,
    confirmClear,
    importPreview,
    paletteOpen,
    shortcutsOpen,
    motionLocked,
    reduceMotion,
    editorTab,
    sectionFocus,
    tourOpen,
    cycleLayout,
    handleThemeModeChange,
    handleMotionReducedChange,
    notify,
  ]);

  const paletteActions = useMemo<PaletteAction[]>(() => {
    const store = useResumeStore.getState();
    const actions: PaletteAction[] = [
      {
        id: "tab-content",
        group: "Go",
        label: "Open Content tab",
        hint: "Alt+1",
        run: () => {
          setEditorTab("content");
          setMobilePane("editor");
        },
      },
      {
        id: "tab-style",
        group: "Go",
        label: "Open Style tab",
        hint: "Alt+2",
        run: () => {
          setEditorTab("style");
          setMobilePane("editor");
        },
      },
      {
        id: "tab-ats",
        group: "Go",
        label: "Open CV Doctor (ATS match) tab",
        hint: "Alt+3",
        run: () => {
          setEditorTab("ats");
          setMobilePane("doctor");
        },
      },
      {
        id: "tab-tools",
        group: "Go",
        label: "Open Tools tab (variants, exports, share, cover letter, AI)",
        hint: "Alt+4",
        run: () => {
          setEditorTab("tools");
          setMobilePane("editor");
        },
      },
      { id: "about", group: "Go", label: "About this project", run: () => setAboutOpen(true) },
    ];

    for (const option of VIEW_OPTIONS) {
      actions.push({
        id: `layout-${option.id}`,
        group: "Layout",
        label: `Use ${option.label} layout`,
        hint: option.hint,
        run: () => useResumeStore.getState().setDesign({ template: option.id }),
      });
    }
    for (const theme of THEME_OPTIONS) {
      actions.push({
        id: `paper-${theme.id}`,
        group: "Paper",
        label: `Paper theme: ${theme.label}`,
        hint: theme.hint,
        run: () => useResumeStore.getState().setDesign({ theme: theme.id }),
      });
    }
    for (const density of DENSITY_OPTIONS) {
      actions.push({
        id: `density-${density.id}`,
        group: "Paper",
        label: `Density: ${density.label}`,
        run: () => useResumeStore.getState().setDesign({ density: density.id }),
      });
    }
    for (const paper of Object.keys(PAPER_OPTIONS) as Array<keyof typeof PAPER_OPTIONS>) {
      actions.push({
        id: `size-${paper}`,
        group: "Paper",
        label: `Paper size: ${PAPER_OPTIONS[paper].label}`,
        run: () => useResumeStore.getState().setDesign({ paperSize: paper }),
      });
    }
    actions.push(
      {
        id: "guides",
        group: "Layout",
        label: `${store.design.showGuides ? "Hide" : "Show"} page-break guides`,
        run: () => {
          const state = useResumeStore.getState();
          state.setDesign({ showGuides: !state.design.showGuides });
        },
      },
      {
        id: "metrics-band",
        group: "Layout",
        label: `${store.design.showMetrics ? "Hide" : "Show"} the impact metric band`,
        run: () => {
          const state = useResumeStore.getState();
          state.setDesign({ showMetrics: !state.design.showMetrics });
        },
      },
      { id: "fit-1", group: "Action", label: "Fit resume to 1 page", run: () => requestFitPages(1) },
      { id: "fit-2", group: "Action", label: "Fit resume to 2 pages", run: () => requestFitPages(2) },
      { id: "print", group: "Action", label: "Print / Save as PDF", hint: "Print dialog", run: handlePrint },
      { id: "export-json", group: "Action", label: "Export JSON backup", run: handlePaletteExportJson },
      { id: "export-docx", group: "Action", label: "Export Word (.docx)", run: handlePaletteExportDocx },
      {
        id: "copy-markdown",
        group: "Action",
        label: "Copy resume as Markdown",
        run: () => {
          const state = useResumeStore.getState();
          void copyToClipboard(resumeToPlainText(state.data, state.design, "md")).then((ok) =>
            notify(
              ok ? "Resume copied as Markdown." : "Could not copy automatically. Use Tools → Export formats instead.",
              ok ? "success" : "error",
            ),
          );
        },
      },
      {
        id: "theme-toggle",
        group: "App",
        label: `Switch app theme to ${themeMode === "light" ? "Black" : "Light"}`,
        hint: "Alt+T",
        run: () => {
          const state = useResumeStore.getState();
          handleThemeModeChange(state.themeMode === "light" ? "black" : "light");
        },
      },
    );
    if (!motionLocked) {
      actions.push({
        id: "motion-toggle",
        group: "App",
        label: reduceMotion ? "Switch motion to Full" : "Switch motion to Reduced",
        hint: "Alt+M",
        run: () => handleMotionReducedChange(!reduceMotion),
      });
    }
    for (const variant of store.variants) {
      actions.push({
        id: `variant-${variant.id}`,
        group: "Variants",
        label: `Switch to variant: ${variant.name}`,
        run: () => {
          useResumeStore.getState().applyVariant(variant.id);
          notify(`Variant “${variant.name}” loaded with its layout and target job.`, "success");
        },
      });
    }
    for (const draft of store.snapshots) {
      actions.push({
        id: `draft-${draft.id}`,
        group: "Drafts",
        label: `Restore draft: ${draft.name}`,
        run: () => {
          useResumeStore.getState().restoreDraft(draft.id);
          notify(`Draft “${draft.name}” restored.`, "info");
        },
      });
    }
    actions.push({
      id: "shortcuts",
      group: "Help",
      label: "Keyboard shortcuts",
      hint: "Shift + ?",
      run: () => setShortcutsOpen(true),
    });
    return actions;
  }, [
    variants,
    savedDrafts,
    design,
    themeMode,
    reduceMotion,
    motionLocked,
    handlePrint,
    handleThemeModeChange,
    handleMotionReducedChange,
    handlePaletteExportJson,
    handlePaletteExportDocx,
    notify,
  ]);

  if (shareSnapshot) {
    return <SharePreview snapshot={shareSnapshot} onImport={handleImportShared} onExit={handleExitShared} />;
  }

  return (
    <>
      <div
        className="app-shell"
        data-editor-side={editorSide}
        style={{ "--editor-width": `${editorWidth}px` } as CSSProperties}
      >
        <TopBar
          data={data}
          report={report}
          completion={completion}
          onOpenAts={handleOpenAts}
          onPrint={handlePrint}
          onNotify={notify}
          onExportOpen={handleCloseTour}
          onPreviewImport={handlePreviewImport}
          onOpenAbout={handleOpenAbout}
          onOpenWizard={() => handleOpenWizard("welcome")}
          onOpenTemplateFont={() => handleOpenWizard("template")}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          editorSide={editorSide}
          onEditorSideChange={handleEditorSideChange}
          themeMode={themeMode}
          onThemeModeChange={handleThemeModeChange}
          appAccent={appAccent}
          onAppAccentChange={handleAppAccentChange}
          motionReduced={reduceMotion}
          motionLocked={motionLocked}
          onMotionReducedChange={handleMotionReducedChange}
        />

        <div className="mobile-switch" role="tablist" aria-label="Workspace pane">
          <motion.button
            type="button"
            role="tab"
            id="mobile-tab-editor"
            data-pane="editor"
            aria-selected={mobilePane === "editor"}
            aria-controls="pane-editor"
            className={cn("mobile-switch-btn", mobilePane === "editor" && "is-active")}
            onClick={() => handleMobilePane("editor")}
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
          >
            {mobilePane === "editor" ? (
              <motion.span
                layoutId="mobile-pane-pill"
                className="mobile-switch-pill"
                transition={SPRING}
                aria-hidden="true"
              />
            ) : null}
            <PenLine size={14} aria-hidden="true" />
            <span>Editor</span>
          </motion.button>
          <motion.button
            type="button"
            role="tab"
            id="mobile-tab-preview"
            data-pane="preview"
            aria-selected={mobilePane === "preview"}
            aria-controls="pane-preview"
            className={cn("mobile-switch-btn", mobilePane === "preview" && "is-active")}
            onClick={() => handleMobilePane("preview")}
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
          >
            {mobilePane === "preview" ? (
              <motion.span
                layoutId="mobile-pane-pill"
                className="mobile-switch-pill"
                transition={SPRING}
                aria-hidden="true"
              />
            ) : null}
            <Eye size={14} aria-hidden="true" />
            <span>Preview</span>
          </motion.button>
          <motion.button
            type="button"
            role="tab"
            id="mobile-tab-doctor"
            data-pane="doctor"
            aria-selected={mobilePane === "doctor"}
            aria-controls="pane-editor"
            className={cn("mobile-switch-btn", mobilePane === "doctor" && "is-active")}
            onClick={() => handleMobilePane("doctor")}
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
          >
            {mobilePane === "doctor" ? (
              <motion.span
                layoutId="mobile-pane-pill"
                className="mobile-switch-pill"
                transition={SPRING}
                aria-hidden="true"
              />
            ) : null}
            <ShieldCheck size={14} aria-hidden="true" />
            <span>CV Doctor</span>
            <span className="mobile-switch-score">{report.overall}</span>
          </motion.button>
        </div>

        <SpatialStage className="workspace-stage" contentClassName="workspace" perspective={SPATIAL.perspective}>
          <div
            id="pane-editor"
            role="tabpanel"
            aria-labelledby={mobilePane === "doctor" ? "mobile-tab-doctor" : "mobile-tab-editor"}
            className={cn(
              "workspace-pane editor-slot",
              mobilePane === "preview" && "is-hidden-mobile",
            )}
          >
            {/* pane-motion: the wrapper ResumeStudio glides when the Hand switch mirrors the workspace. */}
            <motion.div className="pane-motion" animate={editorPanes}>
              <EditorPane
                activeTab={editorTab}
                onTabChange={setEditorTab}
                report={report}
                onOpenEnhancer={setEnhanceRequest}
                onRequestClear={() => setConfirmClear(true)}
                onNotify={notify}
                activeSection={sectionFocus}
                onActiveSectionChange={setSectionFocus}
                onOpenPalette={() => setPaletteOpen(true)}
              />
            </motion.div>
            <PaneResizer
              side={editorSide}
              width={editorWidth}
              onCommit={handleEditorWidthCommit}
              onReset={handleEditorWidthReset}
            />
          </div>
          <div
            id="pane-preview"
            role="tabpanel"
            aria-labelledby="mobile-tab-preview"
            className={cn(
              "workspace-pane canvas-slot",
              mobilePane !== "preview" && "is-hidden-mobile",
            )}
          >
            <motion.div className="pane-motion" animate={canvasPanes}>
              <CanvasPane data={data} design={design} />
            </motion.div>
          </div>
        </SpatialStage>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>

      <ImportPreviewModal
        parsed={importPreview?.parsed ?? null}
        fileName={importPreview?.fileName ?? ""}
        source={importPreview?.source ?? "text"}
        onCancel={() => setImportPreview(null)}
        onConfirm={handleConfirmImport}
      />

      <EnhanceModal
        request={enhanceRequest}
        onClose={() => setEnhanceRequest(null)}
        onApply={handleApplyRewrite}
        onApplySplit={handleApplySplit}
      />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} groups={SHORTCUT_GROUPS} />

      <ConfirmDialog
        open={confirmClear}
        title="Reset workspace?"
        description="This removes your profile, summary, experience, education, skills, projects, impact metrics, target job description, and cover letter from this browser. Your layout settings stay as they are, and your saved variants and draft snapshots stay. Download a JSON backup first if you might need this content."
        confirmLabel="Reset workspace"
        cancelLabel="Keep my resume"
        secondaryAction={{ label: "Download backup first", onClick: handlePaletteExportJson }}
        onCancel={() => setConfirmClear(false)}
        onConfirm={handleConfirmClear}
      />

      <OnboardingWizard
        open={wizard.open}
        step={wizard.step}
        onStepChange={(step) => setWizard((current) => (current.open ? { ...current, step } : current))}
        onFinish={handleWizardFinish}
        onSkip={handleWizardSkip}
        onUploadFile={handleWizardUpload}
        onPasteText={handleWizardPaste}
      />

      <OnboardingTour open={tourOpen} onClose={handleCloseTour} />

      <AboutDialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onReplayIntro={handleReplayWelcome}
      />

      <PrintResume data={data} design={design} coverLetter={coverLetter} />
    </>
  );
}

export default function ResumeStudio() {
  const [hydrated, setHydrated] = useState(false);
  const [settled, setSettled] = useState(false);
  const themeMode = useResumeStore((state) => state.themeMode);
  const appAccent = useResumeStore((state) => state.appAccent);
  // One flag for the whole app: OS prefers-reduced-motion, the Motion switch (Full / Reduced) or
  // the low-end device heuristic (auto mode). It drives MotionConfig below, the `data-motion`
  // attribute used by the CSS-only animations, and the boot hold.
  const reduceMotion = useAppReducedMotion();

  // Apply the app theme (light | black) and accent (sky | violet | emerald | amber | rose) to <html>
  // and keep the browser's theme-color in sync. The inline script in layout.tsx sets both attributes
  // before first paint; this effect is the source of truth after every change (including the values
  // restored from localStorage on rehydrate).
  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = appThemeColor(themeMode);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.dataset.accent = appAccent;
  }, [appAccent]);

  // Mirror the effective motion setting to <html data-motion="full|reduce">. The inline boot
  // script in layout.tsx sets data-motion="reduce" before first paint for every reduced visitor,
  // so the CSS-only drift/boot animations never start; this effect is the source of truth after.
  useEffect(() => {
    document.documentElement.dataset.motion = reduceMotion ? "reduce" : "full";
  }, [reduceMotion]);

  useEffect(() => {
    let active = true;
    // Keep the boot curtain up briefly so its staggered steps settle, unless motion is reduced —
    // then the studio appears as soon as it is ready. The store has not rehydrated yet at this
    // point, so the persisted preference is read straight from localStorage (same rule as
    // useAppReducedMotion and the inline boot script).
    const bootReduced = resolveReducedMotion(readStoredMotionPref(), {
      system: systemPrefersReducedMotion(),
      lowEnd: isLowEndDevice(),
    });
    let holdTimer: number | null = null;
    if (bootReduced) {
      setSettled(true);
    } else {
      holdTimer = window.setTimeout(() => {
        if (active) setSettled(true);
      }, BOOT_HOLD_MS);
    }

    const release = () => {
      if (active) setHydrated(true);
    };

    // The curtain must never stay up because of storage: a corrupt snapshot, a storage API that
    // throws (private mode, blocked site data) or a rehydrate call that never settles all fall
    // through to `release`, so the studio opens with the default data instead of stalling here.
    try {
      Promise.resolve(useResumeStore.persist.rehydrate()).catch(() => undefined).finally(release);
    } catch {
      release();
    }
    const failsafeTimer = window.setTimeout(release, BOOT_HYDRATE_FAILSAFE_MS);

    return () => {
      active = false;
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, []);

  const ready = hydrated && settled;

  return (
    <MotionProvider>
      <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
        <div className="studio-root">
          {/* Registers public/sw.js in production builds (offline app shell; never touches resume data). */}
          <PwaRegistrar />
          {/* `initial` lets the boot curtain's staggered steps play on first load;
              the default (off) keeps the studio itself from replaying entrances. */}
          <StudioTransition variant="wait" initial>
            {ready ? (
              <StudioSwap key="workspace">
                <Workspace />
              </StudioSwap>
            ) : (
              <BootScreen key="boot" />
            )}
          </StudioTransition>
        </div>
      </MotionConfig>
    </MotionProvider>
  );
}

/**
 * Crossfade wrapper between the boot curtain and the studio. Opacity only:
 * a transform here would briefly become the containing block for the intro
 * and modal overlays that render inside the workspace.
 */
function StudioSwap({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="studio-swap"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: DURATIONS.slow, ease: EASINGS.out } }}
      exit={{ opacity: 0, transition: { duration: DURATIONS.exit, ease: EASINGS.in } }}
    >
      {children}
    </motion.div>
  );
}
