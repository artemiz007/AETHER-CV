"use client";

import type { ReactNode } from "react";
import { Coffee, ExternalLink, Github, HandCoins, Heart } from "lucide-react";
import {
  SUPPORT_CONFIG,
  resolveSupportLinks,
  resolveSupportUpi,
  type SupportIcon,
} from "@/lib/support";
import { cn } from "@/lib/utils";

const ICONS: Record<SupportIcon, ReactNode> = {
  coffee: <Coffee size={15} aria-hidden="true" />,
  heart: <Heart size={15} aria-hidden="true" />,
  sponsor: <Github size={15} aria-hidden="true" />,
  link: <HandCoins size={15} aria-hidden="true" />,
};

/**
 * Donation box. Renders outbound support links from SUPPORT_CONFIG; until the
 * config is filled in it shows a quiet "not set up yet" placeholder so the
 * slot is visible without pretending there is a payment option.
 */
export function DonateBox({ className }: { className?: string }) {
  const links = resolveSupportLinks();
  const upi = resolveSupportUpi();
  const live = links.length > 0 || upi !== null;

  return (
    <section
      className={cn("donate-box", live ? "is-live" : "is-placeholder", className)}
      aria-labelledby="donate-box-title"
    >
      <div className="donate-head">
        <span className="donate-icon" aria-hidden="true">
          <Heart size={16} />
        </span>
        <div className="donate-head-copy">
          <h4 className="donate-title" id="donate-box-title">
            Support AETHER // CV
          </h4>
          <p className="donate-copy">{SUPPORT_CONFIG.message}</p>
        </div>
      </div>

      {live ? (
        <>
          {links.length > 0 ? (
            <div className="donate-links">
              {links.map((link) => (
                <a
                  key={link.id}
                  className="donate-link"
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="donate-link-icon" aria-hidden="true">
                    {ICONS[link.icon]}
                  </span>
                  <span className="donate-link-copy">
                    <strong>{link.label}</strong>
                    <span>{link.hint}</span>
                  </span>
                  <ExternalLink size={13} className="donate-link-go" aria-hidden="true" />
                </a>
              ))}
            </div>
          ) : null}
          {upi ? (
            <p className="donate-upi">
              <span>{upi.label}</span>
              <code>{upi.id}</code>
            </p>
          ) : null}
          <p className="donate-note">
            Links open the provider&apos;s own site in a new tab. AETHER // CV never sees or stores payment details.
          </p>
        </>
      ) : (
        <p className="donate-placeholder">
          <span className="donate-placeholder-dot" aria-hidden="true" />
          Donation links are not set up yet. This box is ready — it will show them here as soon as they are added.
        </p>
      )}
    </section>
  );
}
