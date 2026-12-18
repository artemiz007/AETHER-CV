import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Lora, Manrope, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./resume.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AETHER // CV — Resume Studio",
  description:
    "A futuristic, telemetry-driven resume studio with five live layouts, a photo cropper, typography and per-section size controls, paper themes and accents, ATS analysis, and crisp PDF export.",
  applicationName: "AETHER // CV",
  authors: [{ name: "AETHER // CV" }],
  keywords: ["resume builder", "CV maker", "ATS checker", "PDF resume", "career"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07090E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} ${manrope.variable} ${lora.variable}`}
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
