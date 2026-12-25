"use client";

import { ArrowUpRight, Code2, Compass, Github, Mail, RotateCcw, Sparkles } from "lucide-react";
import { SupportSection } from "./SupportSection";
import { Modal } from "./Modal";

export const DEVELOPER_PORTFOLIO_URL = "https://artemiz007.github.io/portfolio";
export const DEVELOPER_GITHUB_URL = "https://github.com/artemiz007";
export const PROJECT_REPO_URL = "https://github.com/artemiz007/AETHER-CV";
export const DEVELOPER_EMAIL = "gokulnandan007@gmail.com";

const FEATURES = [
  "Seven animated resume layouts: Executive Editorial, Chronicle Timeline, Impact Matrix, Spotlight Sidebar, Classic Ledger, Meridian Band, and Atelier Minimal",
  "Section colour controls: match the accent, pick a separate colour for section titles, or use ink, with an optional tinted headings band",
  "Rearrange sections by dragging a section header in the Content tab, or with the up and down buttons",
  "Profile photo with a built-in cropper: drag to pan, zoom, rotate 90°, and choose circle, rounded, or square framing",
  "Typography controls: nine typefaces, text size, line spacing, and independent size for every section, with px read-outs",
  "Five paper themes, six accents, three density presets, and A4 or US Letter stock",
  "Client-side ATS analyzer, Perfect CV checklist, keyword matching against a target job description, and bullet rewriter suggestions",
  "Guided onboarding wizard: welcome, template, typography, starter data, then the editor",
  "JSON backups plus PDF, Word (.docx), text, HTML and image OCR import — processed in the browser",
  "One Export menu with PDF, Word, HTML, Markdown, text and JSON backup, with an ATS-friendly print layout",
  "Optional AI bullet rewrites and cover letters with your own API key, plus a step-by-step setup guide in Tools",
];

const STACK = [
  "Next.js 15",
  "React 19",
  "TypeScript",
  "Tailwind CSS",
  "Framer Motion",
  "Zustand",
  "pdf.js",
  "Mammoth",
  "lucide-react",
];

export function AboutDialog({
  open,
  onClose,
  onReplayIntro,
}: {
  open: boolean;
  onClose: () => void;
  onReplayIntro: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="About"
      title="AETHER // CV"
      description="A futuristic, telemetry-driven resume studio that runs entirely in your browser."
      size="lg"
      closeLabel="Close about dialog"
      footer={
        <>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              onClose();
              onReplayIntro();
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Replay welcome
          </button>
          <a
            className="btn btn-primary"
            href={DEVELOPER_PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit the developer&apos;s portfolio
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </>
      }
    >
      <div className="about">
        <section className="about-hero">
          <span className="about-avatar" aria-hidden="true">
            G
          </span>
          <div className="about-hero-copy">
            <span className="about-eyebrow">Designed and built by</span>
            <h3 className="about-name">Gokul Nandakumar</h3>
            <span className="about-role">Product designer &amp; web engineer · Dubai, UAE</span>
          </div>
        </section>

        <section className="about-section">
          <h4 className="about-section-title">
            <Compass size={14} aria-hidden="true" />
            About the developer
          </h4>
          <p className="about-copy">
            I&apos;m a product designer and web engineer based in Dubai. My work sits where strategy, interface
            design, and front-end engineering meet — with a bias for clarity over clutter. I turn operational
            complexity into brand systems, product interfaces, and Next.js web products that make the next action
            obvious.
          </p>
          <p className="about-copy">
            AETHER // CV applies that same lens to job applications: a clear structure, telemetry that tells you what
            to fix next, and nothing on the screen that makes the next action harder to find.
          </p>
        </section>

        <section className="about-section">
          <h4 className="about-section-title">
            <Sparkles size={14} aria-hidden="true" />
            What&apos;s inside
          </h4>
          <ul className="about-list">
            {FEATURES.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </section>

        <section className="about-section">
          <h4 className="about-section-title">
            <Code2 size={14} aria-hidden="true" />
            Built with
          </h4>
          <div className="about-chips">
            {STACK.map((item) => (
              <span className="about-chip" key={item}>
                {item}
              </span>
            ))}
          </div>
        </section>

        <section className="about-section">
          <h4 className="about-section-title">Links</h4>
          <div className="about-links">
            <a className="about-link" href={DEVELOPER_PORTFOLIO_URL} target="_blank" rel="noopener noreferrer">
              <span className="about-link-icon" aria-hidden="true">
                <ArrowUpRight size={15} />
              </span>
              <span className="about-link-copy">
                <strong>Developer portfolio</strong>
                <span>artemiz007.github.io/portfolio</span>
              </span>
              <ArrowUpRight size={14} className="about-link-go" aria-hidden="true" />
            </a>
            <a className="about-link" href={PROJECT_REPO_URL} target="_blank" rel="noopener noreferrer">
              <span className="about-link-icon" aria-hidden="true">
                <Github size={15} />
              </span>
              <span className="about-link-copy">
                <strong>Source code</strong>
                <span>github.com/artemiz007/AETHER-CV</span>
              </span>
              <ArrowUpRight size={14} className="about-link-go" aria-hidden="true" />
            </a>
            <a className="about-link" href={DEVELOPER_GITHUB_URL} target="_blank" rel="noopener noreferrer">
              <span className="about-link-icon" aria-hidden="true">
                <Github size={15} />
              </span>
              <span className="about-link-copy">
                <strong>GitHub</strong>
                <span>github.com/artemiz007</span>
              </span>
              <ArrowUpRight size={14} className="about-link-go" aria-hidden="true" />
            </a>
            <a className="about-link" href={`mailto:${DEVELOPER_EMAIL}`}>
              <span className="about-link-icon" aria-hidden="true">
                <Mail size={15} />
              </span>
              <span className="about-link-copy">
                <strong>Email</strong>
                <span>{DEVELOPER_EMAIL}</span>
              </span>
              <ArrowUpRight size={14} className="about-link-go" aria-hidden="true" />
            </a>
          </div>
        </section>

        <SupportSection />

        <p className="about-foot">
          Open source under the repository above. No account, no backend, no analytics — your resume is stored only in
          this browser.
        </p>
      </div>
    </Modal>
  );
}
