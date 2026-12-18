/**
 * Boot curtain timing, shared by ResumeStudio (the hold timer that lifts the
 * curtain) and BootScreen (the loading bar). Keeping both on these constants
 * guarantees the bar reads 100% at the exact moment the splash screen ends.
 */

/** How long the boot curtain stays up before the studio takes over (ms). */
export const BOOT_HOLD_MS = 2500;

/** The same hold in seconds, for Framer Motion transitions. */
export const BOOT_HOLD_S = BOOT_HOLD_MS / 1000;

/**
 * Upper bound on waiting for localStorage rehydration (ms). The curtain lifts once this
 * passes even if the persisted snapshot never finishes loading (for example locked or
 * failing storage), so the studio always opens with the default or last-saved data.
 */
export const BOOT_HYDRATE_FAILSAFE_MS = 5000;

/** When the bar starts filling, counted from the moment BootScreen mounts (s). */
export const BOOT_BAR_DELAY_S = 0.5;

/**
 * Fill duration: everything left of the hold after the delay, so the bar moves
 * at a constant rate and reaches 100% at BOOT_HOLD_S — not before, not after.
 */
export const BOOT_BAR_FILL_S = BOOT_HOLD_S - BOOT_BAR_DELAY_S;
