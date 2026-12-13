import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/hackathon/Shell";
import { CopyButton } from "@/components/hackathon/CopyButton";
import { BASE } from "@/lib/hackathon/base";
import { LESSONS, lessonBySlug } from "@/lib/hackathon/academy";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const l = lessonBySlug(params.slug);
  return { title: l ? `${l.title} · Academy · BOFFO_` : "Academy · BOFFO_" };
}

export default function Lesson({ params }: { params: { slug: string } }) {
  const lesson = lessonBySlug(params.slug);
  if (!lesson) notFound();
  const i = LESSONS.indexOf(lesson);
  const next = LESSONS[i + 1];
  const prev = LESSONS[i - 1];

  return (
    <Shell>
      <article className="hx-lesson">
        <Link href={`${BASE}/academy`} className="hx-back">
          ← Academy
        </Link>
        <header className="hx-hub-head hx-rise">
          <span className="hx-kicker">
            Lesson {String(i + 1).padStart(2, "0")} · {lesson.level} · {lesson.minutes} min
          </span>
          <h1>{lesson.title}</h1>
          <p className="muted">{lesson.summary}</p>
        </header>

        {lesson.sections.map((s) => (
          <section key={s.heading} className="hx-lesson-section">
            <h2>{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section className="hx-takeaways">
          <span className="hx-kicker">Takeaways</span>
          <ul>
            {lesson.takeaways.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        <section className="hx-card-side hx-tryit">
          <span className="hx-kicker">Try it in a game</span>
          <p className="hx-prompt-text">{lesson.tryIt}</p>
          <div className="hx-card-actions">
            <CopyButton text={lesson.tryIt} label="Copy prompt" />
            <Link href={BASE} className="btn btn-primary btn-small">
              Play a hackathon →
            </Link>
          </div>
        </section>

        <nav className="hx-lesson-nav" aria-label="Lessons">
          {prev ? (
            <Link href={`${BASE}/academy/${prev.slug}`}>
              <span className="hx-lesson-meta">← Previous</span>
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`${BASE}/academy/${next.slug}`} className="is-next">
              <span className="hx-lesson-meta">Next →</span>
              {next.title}
            </Link>
          ) : (
            <Link href={BASE} className="is-next">
              <span className="hx-lesson-meta">Done →</span>
              Play a hackathon
            </Link>
          )}
        </nav>
      </article>
    </Shell>
  );
}
