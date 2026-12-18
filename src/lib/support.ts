/**
 * Donation box configuration.
 *
 * The box is wired into the About dialog but ships switched off. To turn it on
 * later, paste your own links below and flip `enabled` to true — no component
 * changes are needed. Only https links are rendered, and nothing here processes
 * payments: each entry is a plain outbound link (or a UPI id shown as text).
 */
export type SupportIcon = "coffee" | "heart" | "sponsor" | "link";

export interface SupportLink {
  id: string;
  label: string;
  hint: string;
  icon: SupportIcon;
  /** Leave empty to hide this entry. Must start with https:// to be shown. */
  url: string;
}

export interface SupportConfig {
  /** Master switch: false shows the "not set up yet" placeholder card. */
  enabled: boolean;
  /** One or two sentences shown above the buttons. */
  message: string;
  links: SupportLink[];
  /** Optional UPI id shown as selectable text (no payment link is generated). */
  upi: { label: string; id: string };
  /** One extra custom link, e.g. a Razorpay/Stripe payment page or a sponsor page. */
  custom: { label: string; hint: string; url: string };
}

export const SUPPORT_CONFIG: SupportConfig = {
  enabled: false,
  message:
    "AETHER // CV is free and runs entirely in your browser — no account, no tracking. If it helped you land an interview, you can chip in toward its upkeep.",
  links: [
    { id: "kofi", label: "Ko-fi", hint: "One-off coffee", icon: "coffee", url: "" },
    { id: "bmc", label: "Buy Me a Coffee", hint: "One-off tip", icon: "heart", url: "" },
    { id: "sponsors", label: "GitHub Sponsors", hint: "Monthly support", icon: "sponsor", url: "" },
  ],
  upi: { label: "UPI", id: "" },
  custom: { label: "", hint: "", url: "" },
};

export interface ResolvedSupportLink extends SupportLink {
  url: string;
}

function isHttpsUrl(value: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(value.trim());
}

/** Turns the config into the list of links that can safely be rendered. */
export function resolveSupportLinks(config: SupportConfig = SUPPORT_CONFIG): ResolvedSupportLink[] {
  if (!config.enabled) return [];
  const links: ResolvedSupportLink[] = [];
  for (const link of config.links) {
    const url = link.url.trim();
    if (!isHttpsUrl(url)) continue;
    links.push({ ...link, url });
  }
  const customUrl = config.custom.url.trim();
  if (isHttpsUrl(customUrl)) {
    links.push({
      id: "custom",
      label: config.custom.label.trim() || "Support the project",
      hint: config.custom.hint.trim() || "Custom link",
      icon: "link",
      url: customUrl,
    });
  }
  return links;
}

/** True when the box has something real to show (links or a UPI id). */
export function isSupportLive(config: SupportConfig = SUPPORT_CONFIG): boolean {
  if (!config.enabled) return false;
  return resolveSupportLinks(config).length > 0 || config.upi.id.trim().length > 0;
}

/** UPI id when the box is live and an id is configured, otherwise "". */
export function resolveSupportUpi(config: SupportConfig = SUPPORT_CONFIG): { label: string; id: string } | null {
  if (!config.enabled) return null;
  const id = config.upi.id.trim();
  if (!id) return null;
  return { label: config.upi.label.trim() || "UPI", id };
}
