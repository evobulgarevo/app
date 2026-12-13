import type { Metadata } from "next";
import { Instrument_Sans, JetBrains_Mono, VT323 } from "next/font/google";
import "./hackathon.css";

// The same type as boffo.ai: Instrument Sans for text, JetBrains Mono for labels, VT323 for pixel numbers.
const sans = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--hx-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--hx-mono" });
const pixel = VT323({ subsets: ["latin"], weight: "400", variable: "--hx-pixel" });

export const metadata: Metadata = {
  title: "Prompt Hackathon · BOFFO_",
  description: "Build something in 3 minutes. A random challenge, a few prompts to AI, and a clock.",
};

// The AI Prompt Hackathon: its own section of BOFFO_ at /ai-prompt-hackathon.
// Its styles are scoped to .hx-app, and its code lives in app/ai-prompt-hackathon,
// components/hackathon and lib/hackathon, so it can move to its own app later.
export default function HackathonLayout({ children }: { children: React.ReactNode }) {
  return <div className={`hx-app ${sans.variable} ${mono.variable} ${pixel.variable}`}>{children}</div>;
}
