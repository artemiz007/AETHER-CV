"use client";

import { ArrowUpRight, Coffee, Heart, HeartHandshake } from "lucide-react";
import { DONATION_URL } from "@/lib/support";

/**
 * Support section in the About dialog. The outbound destination lives in
 * `DONATION_URL` (src/lib/support.ts); no payment code or data collection runs here.
 */
export function SupportSection() {
  return (
    <section className="about-section support-section" aria-labelledby="about-support-title">
      <h4 className="about-section-title" id="about-support-title">
        <Heart size={14} aria-hidden="true" />
        Support
      </h4>
      <div className="support-card">
        <div className="support-card-main">
          <span className="support-icon" aria-hidden="true">
            <HeartHandshake size={16} />
          </span>
          <div className="support-copy">
            <p className="support-lead">
              AETHER // CV is free, private, and built in the open — no account, no tracking, no paywall.
            </p>
            <p className="support-note">
              If it helped you shape a stronger resume, you can chip in toward its hosting and upkeep.
            </p>
          </div>
        </div>
        <a
          className="btn btn-primary support-cta"
          href={DONATION_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Coffee size={15} aria-hidden="true" />
          Support on Buy Me a Coffee
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
