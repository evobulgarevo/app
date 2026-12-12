"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { statusClass, usePortalRequests } from "@/lib/board";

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

  const init = req.initiative;
  const pct = init && init.total > 0 ? Math.round((init.done / init.total) * 100) : 0;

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
        <h3 className="block-title">Your request</h3>
        <p className="request-text">{req.description || "No details."}</p>
      </div>

      <div className="block">
        <h3 className="block-title">Latest update</h3>
        <p className="request-text">{req.public_update || "No update yet."}</p>
      </div>

      <div className="block">
        <h3 className="block-title">Plan</h3>
        {!init && <p className="muted-line">This request is not yet part of a planned initiative.</p>}

        {init && (
          <div className="plan">
            <div className="plan-head">
              <span className="key">{init.key}</span>
              <span className="plan-title">{init.title}</span>
              <span className={`pill pill-${statusClass(init.status)}`}>{init.status}</span>
            </div>
            {init.quarter && <p className="muted-line">Planned for {init.quarter.replace("-", " ")}</p>}
            {init.summary && <p className="request-text">{init.summary}</p>}

            <div className="progress" aria-label={`${pct}% complete`}>
              <div className="progress-bar" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted-line">
              {init.done} of {init.total} tasks complete
            </p>

            {init.tasks.length > 0 && (
              <ul className="sub-list">
                {init.tasks.map((t) => (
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
