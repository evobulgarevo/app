import Link from "next/link";
import Shell from "@/components/hackathon/Shell";
import { BASE } from "@/lib/hackathon/base";
import { LESSONS } from "@/lib/hackathon/academy";

export const metadata = { title: "Academy · Prompt Hackathon · BOFFO_" };

// Short lessons on building with AI, in the order they are best read.
export default function Academy() {
  const total = LESSONS.reduce((n, l) => n + l.minutes, 0);
  return (
    <Shell>
      <header className="hx-hub-head hx-rise">
        <span className="hx-kicker">Academy</span>
        <h1>Learn to build with AI</h1>
        <p className="muted">
          {LESSONS.length} short lessons, about {total} minutes in all. From how AI writes a page to a plan for winning
          a 3-minute hackathon. Every lesson ends with a prompt to try.
        </p>
      </header>

      <ol className="hx-lessons">
        {LESSONS.map((l, i) => (
          <li key={l.slug}>
            <Link href={`${BASE}/academy/${l.slug}`} className="hx-lesson-row">
              <span className="hx-lesson-n">{String(i + 1).padStart(2, "0")}</span>
              <span className="grow">
                <span className="hx-lesson-meta">
                  {l.level} · {l.minutes} min
                </span>
                <strong>{l.title}</strong>
                <span className="muted">{l.summary}</span>
              </span>
              <span className="hx-mode-arrow" aria-hidden>
                →
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <div className="hx-academy-cta">
        <div>
          <strong>Need words to start with?</strong>
          <span className="muted">The prompt library has ready-made prompts for every kind of challenge.</span>
        </div>
        <Link href={`${BASE}/prompts`} className="btn">
          Prompt library →
        </Link>
      </div>
    </Shell>
  );
}
