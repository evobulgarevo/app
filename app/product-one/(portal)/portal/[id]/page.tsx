"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { quarterLabel, usePortalRequests } from "@/lib/board";
import { BriefView } from "@/components/Brief";

// The path a request takes, from submission to delivery.
const STAGES = ["Submitted", "Under review", "Planned", "In progress", "Done"];

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const { rows, loaded, error } = usePortalRequests();
  const req = rows.find((r) => r.id === params.id);

  if (!loaded) return <div className="page page-narrow"><p className="subtle">Loading…</p></div>;
  if (error) return <div className="page page-narrow"><p className="error">{error}</p></div>;
  if (!req) {
    return (
      <div className="page page-narrow">
        <Link href="/product-one/portal" className="back">
          ← Your requests
        </Link>
        <p className="empty">This request was not found.</p>
      </div>
    );
  }

  const plan = req.plan;
  const pct = plan && plan.total > 0 ? Math.round((plan.done / plan.total) * 100) : 0;
  const stageIndex = STAGES.indexOf(req.status);
  const declined = req.status === "Declined";
  const quarter = req.planned_quarter ? quarterLabel(req.planned_quarter) : "";

  return (
    <div className="page page-narrow">
      <Link href="/product-one/portal" className="back">
        ← Your requests
      </Link>

      <header className="page-header">
        <h1>{req.title}</h1>
        <p className="subtle">
          {req.key} · sent {new Date(req.created_at).toLocaleDateString(undefined, { month: "long", day: "numeric" })}
        </p>
      </header>

      {declined ? (
        <p className="notice">This request was declined.{req.public_update ? "" : " Contact the team if you have questions."}</p>
      ) : (
        <ol className="stages" aria-label="Progress">
          {STAGES.map((s, i) => {
            const state = i < stageIndex ? "done" : i === stageIndex ? "current" : "";
            return (
              <li key={s} className={`stage ${state}`} aria-current={state === "current" ? "step" : undefined}>
                <span className="stage-dot">{state === "done" ? "✓" : ""}</span>
                <span className="stage-name">{s}</span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="facts">
        <div className="fact">
          <span className="label">Quarter</span>
          <span className="fact-value">{quarter || "Not set yet"}</span>
        </div>
        <div className="fact">
          <span className="label">Sprint</span>
          <span className="fact-value">{req.planned_sprint || "Not set yet"}</span>
        </div>
        <div className="fact">
          <span className="label">Progress</span>
          <span className="fact-value">{plan && plan.total ? `${pct}%` : "—"}</span>
        </div>
      </div>

      {req.public_update && (
        <section className="section">
          <div className="section-head">
            <h2>Latest update</h2>
          </div>
          <p className="doc-text update-box">{req.public_update}</p>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Plan</h2>
          {plan && (
            <span className="count">
              {plan.done} of {plan.total} done
            </span>
          )}
        </div>
        {!plan && <p className="empty">The team will share the plan here once it&rsquo;s ready.</p>}
        {plan && (
          <>
            <p className="plan-name">{plan.title}</p>
            {plan.summary && <p className="doc-text">{plan.summary}</p>}
            {plan.total > 0 && (
              <span className="bar" aria-label={`${pct}% complete`}>
                <span style={{ width: `${pct}%` }} />
              </span>
            )}
            <ul className="tasks">
              {plan.tasks.map((t) => {
                const state = t.status === "Done" ? "done" : t.status === "To do" ? "todo" : "doing";
                return (
                  <li key={t.key} className={`task ${state === "done" ? "is-done" : ""}`}>
                    <div className="task-row">
                      <span className={`st st-${state} st-static`} aria-hidden="true">
                        {state === "done" ? "✓" : ""}
                      </span>
                      <span className="task-title task-title-static">{t.title}</span>
                      <span className="task-meta">{t.status}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Activity</h2>
        </div>
        {req.timeline.length === 0 && <p className="empty">Nothing yet.</p>}
        <ul className="timeline">
          {req.timeline.map((t, i) => (
            <li key={`${t.at}-${i}`} className="timeline-item">
              <span className="timeline-text">{t.message}</span>
              <span className="timeline-time">{when(t.at)}</span>
            </li>
          ))}
        </ul>
      </section>

      <details className="fold">
        <summary>What you asked for</summary>
        <div className="fold-body">
          {req.description ? <BriefView text={req.description} /> : <p className="doc-text">No details.</p>}
        </div>
      </details>
    </div>
  );
}
