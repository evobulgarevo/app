"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { quarterLabel, statusClass, usePortalRequests } from "@/lib/board";

// The path a request takes, from submission to delivery.
const STAGES = ["Submitted", "Under review", "Planned", "In progress", "Done"];

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const { rows, loaded, error } = usePortalRequests();
  const req = rows.find((r) => r.id === params.id);

  if (!loaded) return <p className="muted-line">Loading…</p>;
  if (error) return <p className="error">{error}</p>;
  if (!req) {
    return (
      <>
        <p className="muted-line">This request was not found.</p>
        <Link href="/portal" className="link">
          ← Back to my requests
        </Link>
      </>
    );
  }

  const plan = req.plan;
  const pct = plan && plan.total > 0 ? Math.round((plan.done / plan.total) * 100) : 0;
  const stageIndex = STAGES.indexOf(req.status);
  const declined = req.status === "Declined";

  return (
    <>
      <nav className="crumb">
        <Link href="/portal" className="link">
          ← My requests
        </Link>
      </nav>

      <div className="title-row">
        <span className="key">{req.key}</span>
        <h2 className="title">{req.title}</h2>
        <span className={`pill pill-${statusClass(req.status)} title-pill`}>{req.status}</span>
      </div>

      <div className="block">
        <ol className="stages" aria-label="Progress">
          {STAGES.map((s, i) => {
            const state = declined ? "" : i < stageIndex ? "done" : i === stageIndex ? "current" : "";
            return (
              <li key={s} className={`stage ${state}`}>
                {s}
              </li>
            );
          })}
        </ol>
        {declined && <p className="muted-line">This request was declined.</p>}
      </div>

      <div className="block">
        <h3 className="block-title">Planned for</h3>
        <p className="request-text">
          {req.planned_quarter ? quarterLabel(req.planned_quarter) : "Not scheduled yet."}
          {req.planned_sprint ? ` · ${req.planned_sprint}` : ""}
        </p>
      </div>

      <div className="block">
        <h3 className="block-title">Latest update</h3>
        <p className="request-text">{req.public_update || "No update yet."}</p>
      </div>

      <div className="block">
        <h3 className="block-title">Activity</h3>
        {req.timeline.length === 0 && <p className="muted-line">Nothing yet.</p>}
        <ul className="timeline">
          {req.timeline.map((t, i) => (
            <li key={`${t.at}-${i}`} className="timeline-item">
              <span className="timeline-time">
                {new Date(t.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="timeline-text">{t.message}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="block">
        <h3 className="block-title">Your request</h3>
        <p className="request-text">{req.description || "No details."}</p>
      </div>

      <div className="block">
        <h3 className="block-title">What needs to happen first</h3>
        {!plan && <p className="muted-line">This request is not yet linked to planned work.</p>}

        {plan && (
          <div className="plan">
            <div className="plan-head">
              <span className="key">{plan.key}</span>
              <span className="plan-title">{plan.title}</span>
              <span className={`pill pill-${statusClass(plan.status)}`}>{plan.status}</span>
            </div>
            {plan.summary && <p className="request-text">{plan.summary}</p>}

            <div className="progress" aria-label={`${pct}% complete`}>
              <div className="progress-bar" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted-line">
              {plan.done} of {plan.total} tasks complete
            </p>

            {plan.tasks.length > 0 && (
              <ul className="sub-list">
                {plan.tasks.map((t) => (
                  <li key={t.key}>
                    <div className={t.status === "Done" ? "sub-row done" : "sub-row"}>
                      <span className="key">{t.key}</span>
                      <span className="row-title">{t.title}</span>
                      <span className={`pill pill-${statusClass(t.status)}`}>{t.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
