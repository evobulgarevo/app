import type { Metadata } from "next";
import "./hackathon.css";

export const metadata: Metadata = {
  title: "AI Prompt Hackathon · BOFFO_",
  description: "Timed hackathons where every prompt counts. Join a room, get a random objective, build it with AI.",
};

// The AI Prompt Hackathon: its own section of BOFFO_ at /ai-prompt-hackathon.
// Its styles are scoped to .hx-app, and its code lives in app/ai-prompt-hackathon,
// components/hackathon and lib/hackathon, so it can move to its own app later.
export default function HackathonLayout({ children }: { children: React.ReactNode }) {
  return <div className="hx-app">{children}</div>;
}
