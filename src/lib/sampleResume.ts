import type { ResumeData, ResumeSnapshot } from "@/types/resume";
import { DEFAULT_DESIGN, DEFAULT_SECTION_ORDER } from "./design";

export const SAMPLE_JOB_DESCRIPTION = `Senior Product Engineer — Payments Platform (Sample target role)

We are looking for a Senior Product Engineer to own complex payments workflows and ship reliable, accessible web applications. You will design and build TypeScript and React interfaces, shape event-driven services in Go, and partner with product and design to turn ambiguous problems into clear customer experiences.

Our platform runs on AWS and Kubernetes with PostgreSQL and Kafka. You should be comfortable with system design, observability, and improving SLOs for high-volume transaction systems. Experience with Terraform, CI/CD, automated testing, and secure API design is important. You will mentor engineers, lead technical discovery, and communicate trade-offs to cross-functional stakeholders. Familiarity with GraphQL and fintech compliance is a plus.`;

export const SAMPLE_RESUME: ResumeData = {
  profile: {
    fullName: "Maya Chen",
    headline: "Senior Product Engineer · Payments & Platform",
    email: "maya.chen@example.dev",
    phone: "+1 (415) 555-0148",
    location: "San Francisco, CA",
    website: "mayachen.dev",
    linkedin: "linkedin.com/in/mayachen",
    profiles: [
      { id: "link-github", label: "GitHub", url: "github.com/mayachen" },
      { id: "link-x", label: "X", url: "x.com/mayachen" },
    ],
    summary:
      "Senior product engineer with 8+ years building payment and platform products used by millions. I turn ambiguous problems into reliable systems and clear interfaces, pairing deep TypeScript and Go expertise with a designer's eye for detail. Known for raising the bar on performance, observability, and developer experience while mentoring teams through change.",
    photo: "",
  },
  experience: [
    {
      id: "exp-arcade",
      role: "Senior Product Engineer",
      company: "Arcade Payments",
      location: "San Francisco, CA",
      startDate: "2022-03",
      endDate: "",
      current: true,
      bullets: [
        {
          id: "exp-arcade-b1",
          text: "Led the rebuild of the merchant checkout in TypeScript and React, lifting conversion 18% and cutting checkout p95 latency from 1.4s to 420ms across 3 markets.",
        },
        {
          id: "exp-arcade-b2",
          text: "Architected an event-driven ledger service in Go and Kafka that processes 2.4M transactions per day with 99.98% uptime and zero reconciliation incidents in 18 months.",
        },
        {
          id: "exp-arcade-b3",
          text: "Mentored 7 engineers and introduced a design-review ritual that reduced rework by 32% and raised internal mobility across the payments group.",
        },
        {
          id: "exp-arcade-b4",
          text: "Partnered with product and compliance to launch a KYC workflow that cleared 96% of applications without manual review and cut onboarding time by 3 days.",
        },
      ],
    },
    {
      id: "exp-northstar",
      role: "Product Engineer II",
      company: "Northstar Labs",
      location: "Seattle, WA",
      startDate: "2019-06",
      endDate: "2022-02",
      current: false,
      bullets: [
        {
          id: "exp-northstar-b1",
          text: "Shipped a self-serve billing portal used by 4,800 accounts, improving invoice accuracy to 99.7% and reducing support tickets by 28%.",
        },
        {
          id: "exp-northstar-b2",
          text: "Built a design system of 42 accessible components in React and Storybook, cutting feature delivery time by 35% across four product squads.",
        },
        {
          id: "exp-northstar-b3",
          text: "Introduced OpenTelemetry tracing and SLO dashboards that shortened incident triage from 45 to 12 minutes.",
        },
      ],
    },
    {
      id: "exp-canopy",
      role: "Software Engineer",
      company: "Canopy Studio",
      location: "Portland, OR",
      startDate: "2017-08",
      endDate: "2019-05",
      current: false,
      bullets: [
        {
          id: "exp-canopy-b1",
          text: "Delivered a subscription platform in Node.js and PostgreSQL for 3 fintech clients, processing $4.2M in first-year renewals.",
        },
        {
          id: "exp-canopy-b2",
          text: "Automated regression testing with Playwright, expanding coverage from 38% to 86% and catching 60+ defects before release.",
        },
      ],
    },
  ],
  education: [
    {
      id: "edu-uw",
      degree: "B.S. Computer Science",
      school: "University of Washington",
      location: "Seattle, WA",
      startDate: "2013-09",
      endDate: "2017-06",
      details: "Graduated with honors · Human–Computer Interaction concentration",
    },
  ],
  skills: [
    { id: "skill-1", name: "TypeScript", category: "Languages" },
    { id: "skill-2", name: "Go", category: "Languages" },
    { id: "skill-3", name: "SQL", category: "Languages" },
    { id: "skill-4", name: "React", category: "Frameworks" },
    { id: "skill-5", name: "Next.js", category: "Frameworks" },
    { id: "skill-6", name: "Node.js", category: "Frameworks" },
    { id: "skill-7", name: "AWS", category: "Infrastructure" },
    { id: "skill-8", name: "Kubernetes", category: "Infrastructure" },
    { id: "skill-9", name: "Terraform", category: "Infrastructure" },
    { id: "skill-10", name: "Kafka", category: "Data" },
    { id: "skill-11", name: "PostgreSQL", category: "Data" },
    { id: "skill-12", name: "OpenTelemetry", category: "Data" },
    { id: "skill-13", name: "System design", category: "Product" },
    { id: "skill-14", name: "Technical discovery", category: "Product" },
    { id: "skill-15", name: "Mentorship", category: "Product" },
    { id: "skill-16", name: "Design systems", category: "Design" },
  ],
  projects: [
    {
      id: "proj-ledgerkit",
      name: "LedgerKit",
      stack: "Go · Kafka · PostgreSQL",
      description:
        "Open-source double-entry ledger toolkit with idempotent writes and reconciliation reports. Adopted by 14 engineering teams.",
      link: "github.com/mayachen/ledgerkit",
    },
    {
      id: "proj-a11y",
      name: "Contrast",
      stack: "TypeScript · React · Playwright",
      description:
        "Accessibility regression toolkit that scans component stories and flags WCAG issues before merge.",
      link: "contrast.tools",
    },
  ],
  metrics: [
    {
      id: "metric-1",
      value: "2.4M",
      label: "Daily transactions",
      detail: "Ledger service at 99.98% uptime",
    },
    {
      id: "metric-2",
      value: "18%",
      label: "Checkout conversion lift",
      detail: "After the TypeScript rebuild",
    },
    {
      id: "metric-3",
      value: "7",
      label: "Engineers mentored",
      detail: "Across 3 product squads",
    },
    {
      id: "metric-4",
      value: "420ms",
      label: "Checkout p95 latency",
      detail: "Down from 1.4 seconds",
    },
  ],
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  hiddenSections: [],
};

export function createEmptyData(): ResumeData {
  return {
    profile: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      linkedin: "",
      profiles: [],
      summary: "",
      photo: "",
    },
    experience: [],
    education: [],
    skills: [],
    projects: [],
    metrics: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
  };
}

export function createSampleSnapshot(): ResumeSnapshot {
  return {
    data: structuredClone(SAMPLE_RESUME),
    design: { ...DEFAULT_DESIGN },
    targetJD: SAMPLE_JOB_DESCRIPTION,
  };
}
