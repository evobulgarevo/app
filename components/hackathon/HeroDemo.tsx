"use client";

import { useEffect, useState } from "react";
import { Window } from "./Chrome";

// A looping, made-up game shown in the lobby hero: the clock ticks, a prompt types
// itself, and the page assembles block by block. Purely decorative.

type Scene = {
  kind: string;
  challenge: string;
  prompts: [string, string];
  variant: "cafe" | "balloon";
};

const SCENES: Scene[] = [
  {
    kind: "Landing page",
    challenge: "Create a landing page for a café that only serves cats.",
    prompts: ["Warm colours, a big hero and a menu with prices", "Add a booking form and a paw-print pattern"],
    variant: "cafe",
  },
  {
    kind: "Game",
    challenge: "Build a game where you keep a balloon in the air by clicking it.",
    prompts: ["An orange balloon, a score and gentle gravity", "Add clouds, a best score and a little wobble"],
    variant: "balloon",
  },
];

const LOOP = 14000;
const STEP = 50;
// Prompt 1 types, then builds; prompt 2 types, then builds; then a short hold.
const T = { type1: 0, build1: 2400, type2: 6800, build2: 9200 };
const TYPE_MS = 2100;
const BUILD_MS = 2400;

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export default function HeroDemo() {
  const [s, setS] = useState({ i: 0, t: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setS({ i: 0, t: LOOP - 1 });
      return;
    }
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setS((p) => (p.t + STEP >= LOOP ? { i: (p.i + 1) % SCENES.length, t: 0 } : { i: p.i, t: p.t + STEP }));
    }, STEP);
    return () => window.clearInterval(id);
  }, []);

  const scene = SCENES[s.i];
  const t = s.t;
  const second = t >= T.type2;
  const typing = clamp((t - (second ? T.type2 : T.type1)) / TYPE_MS);
  const prompt = scene.prompts[second ? 1 : 0];
  const typed = prompt.slice(0, Math.round(prompt.length * typing));
  const b1 = clamp((t - T.build1) / BUILD_MS);
  const b2 = clamp((t - T.build2) / BUILD_MS);
  const used = (t >= T.build1 ? 1 : 0) + (t >= T.build2 ? 1 : 0);
  const building = (b1 > 0 && b1 < 1) || (b2 > 0 && b2 < 1);
  const secs = Math.max(0, 180 - Math.floor((t / 1000) * 6));
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const caretOn = typing > 0 && typing < 1;

  return (
    <Window
      className="hx-demo"
      url="app.boffo.ai/ai-prompt-hackathon"
      status={
        <span className={`hx-live-dot ${building ? "is-building" : ""}`}>{building ? "Building" : "Live"}</span>
      }
    >
      <div className="hx-demo-grid">
        <div className="hx-demo-side">
          <div className="hx-demo-top">
            <span className="hx-chip hx-chip-accent">{scene.kind}</span>
            <span className="hx-demo-clock">{clock}</span>
          </div>
          <p className="hx-demo-challenge">{scene.challenge}</p>
          <div className="hx-demo-prompt">
            <div className="hx-demo-prompt-head">
              <span>Prompt {Math.min(used + 1, 3)} of 3</span>
              <span className="dots small-dots" aria-hidden>
                {[0, 1, 2].map((n) => (
                  <i key={n} className={n < used ? "used" : ""} />
                ))}
              </span>
            </div>
            <p className="hx-demo-typed">
              {typed}
              <span className={`hx-caret ${caretOn ? "on" : ""}`} aria-hidden />
            </p>
          </div>
        </div>
        <div className={`hx-mock hx-mock-${scene.variant} ${b2 > 0.2 ? "v2" : ""}`} aria-hidden>
          <Blocks variant={scene.variant} b1={b1} b2={b2} />
          {building && <div className="hx-mock-scan" />}
        </div>
      </div>
    </Window>
  );
}

function Blocks({ variant, b1, b2 }: { variant: Scene["variant"]; b1: number; b2: number }) {
  const first = variant === "cafe"
    ? ["nav", "title", "title2", "sub", "cta", "card c1", "card c2", "card c3"]
    : ["score", "sky", "balloon", "ground", "hint"];
  const second = variant === "cafe" ? ["pattern", "form"] : ["cloud k1", "cloud k2", "best"];
  const n1 = Math.ceil(b1 * first.length);
  const n2 = Math.ceil(b2 * second.length);
  return (
    <>
      {first.map((c, i) => (
        <div key={c} className={`hx-b hx-b-${c.split(" ").join(" hx-b-")} ${i < n1 ? "on" : ""}`} />
      ))}
      {second.map((c, i) => (
        <div key={c} className={`hx-b hx-b-${c.split(" ").join(" hx-b-")} ${i < n2 ? "on" : ""}`} />
      ))}
    </>
  );
}
