/**
 * JSON backup reminder preferences. Stored in localStorage only, so they never
 * travel in exports and "Clear all" never wipes them.
 */

export const BACKUP_STORAGE_KEY = "aether-cv-backup-v1";
/** How often a backup is due (days). */
export const BACKUP_DUE_DAYS = 7;

export interface BackupPrefs {
  /** When the last JSON backup was downloaded (ISO date), or null if never. */
  lastBackupAt: string | null;
  /** Download a backup automatically when it is due and the studio opens. */
  auto: boolean;
}

const DEFAULT_BACKUP_PREFS: BackupPrefs = { lastBackupAt: null, auto: false };

function readRaw(): BackupPrefs {
  try {
    const text = window.localStorage.getItem(BACKUP_STORAGE_KEY);
    if (!text) return { ...DEFAULT_BACKUP_PREFS };
    const parsed = JSON.parse(text) as { lastBackupAt?: unknown; auto?: unknown };
    return {
      lastBackupAt:
        typeof parsed.lastBackupAt === "string" && !Number.isNaN(Date.parse(parsed.lastBackupAt))
          ? parsed.lastBackupAt
          : null,
      auto: parsed.auto === true,
    };
  } catch {
    return { ...DEFAULT_BACKUP_PREFS };
  }
}

function writeRaw(prefs: BackupPrefs): void {
  try {
    window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable: the reminder still works for this visit */
  }
}

export function readBackupPrefs(): BackupPrefs {
  if (typeof window === "undefined") return { ...DEFAULT_BACKUP_PREFS };
  return readRaw();
}

export function setBackupAuto(auto: boolean): BackupPrefs {
  const next = { ...readRaw(), auto };
  writeRaw(next);
  return next;
}

/** Records that a JSON backup was downloaded now. */
export function markBackupDone(): BackupPrefs {
  const next = { ...readRaw(), lastBackupAt: new Date().toISOString() };
  writeRaw(next);
  return next;
}

/** True when there is no backup yet or the last one is older than BACKUP_DUE_DAYS. */
export function isBackupDue(now = Date.now()): boolean {
  const { lastBackupAt } = readRaw();
  if (!lastBackupAt) return true;
  const at = Date.parse(lastBackupAt);
  if (Number.isNaN(at)) return true;
  return now - at >= BACKUP_DUE_DAYS * 24 * 60 * 60 * 1000;
}
