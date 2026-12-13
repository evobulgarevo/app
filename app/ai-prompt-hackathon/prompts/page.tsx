"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Shell from "@/components/hackathon/Shell";
import { CopyButton } from "@/components/hackathon/CopyButton";
import { BASE } from "@/lib/hackathon/base";
import { PROMPTS, PROMPT_KINDS, type PromptKind } from "@/lib/hackathon/prompts";

// Ready-made prompts for the builds and moments that come up in a hackathon.
export default function Prompts() {
  const [kind, setKind] = useState<PromptKind | "All">("All");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return PROMPTS.filter(
      (p) =>
        (kind === "All" || p.kind === kind) &&
        (!s || p.title.toLowerCase().includes(s) || p.text.toLowerCase().includes(s)),
    );
  }, [kind, q]);

  return (
    <Shell>
      <header className="hx-hub-head hx-rise">
        <span className="hx-kicker">Prompt library</span>
        <h1>Prompts that win hackathons</h1>
        <p className="muted">
          {PROMPTS.length} ready-made prompts for first builds, games, apps, styling, fixes and polish. Copy one, fill
          in the [brackets], and send it in your game. New to this?{" "}
          <Link href={`${BASE}/academy`} className="hx-inline-link">
            Start with the Academy
          </Link>
          .
        </p>
      </header>

      <div className="hx-toolbar hx-prompt-toolbar">
        <div className="hx-tabs hx-tabs-wrap" role="tablist">
          {(["All", ...PROMPT_KINDS] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <input
          className="hx-search"
          type="search"
          placeholder="Search prompts"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search prompts"
        />
      </div>

      {shown.length === 0 ? (
        <div className="hx-empty">
          <p className="muted">No prompts match. Try another word.</p>
        </div>
      ) : (
        <div className="hx-prompt-grid">
          {shown.map((p) => (
            <article key={p.id} className="hx-prompt-card">
              <span className="hx-lesson-meta">{p.kind}</span>
              <h3>{p.title}</h3>
              <p className="hx-prompt-text">{p.text}</p>
              {p.tip && <p className="muted small">{p.tip}</p>}
              <div className="hx-card-actions">
                <CopyButton text={p.text} />
              </div>
            </article>
          ))}
        </div>
      )}
    </Shell>
  );
}
