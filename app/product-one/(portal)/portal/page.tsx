"use client";

import Link from "next/link";
import { quarterLabel, statusClass, usePortalRequests } from "@/lib/board";

export default function MyRequestsPage() {
  const { rows, loaded, error } = usePortalRequests();

  return (
    <div className="page page-narrow">
      <header className="page-header page-header-row">
        <div>
          <h1>Your requests</h1>
          <p className="subtle">Follow each request from review to delivery.</p>
        </div>
        <Link href="/product-one/portal/new" className="btn btn-primary">
          New request
        </Link>
      </header>

      {error && <p className="error">{error}</p>}
      {loaded && rows.length === 0 && (
        <div className="empty-state">
          <h2>Nothing here yet</h2>
          <p>Send your first request and you&rsquo;ll see when it&rsquo;s planned and how it&rsquo;s going.</p>
          <Link href="/product-one/portal/new" className="btn btn-primary">
            New request
          </Link>
        </div>
      )}

      <ul className="req-cards">
        {rows.map((r) => {
          const pct = r.plan && r.plan.total ? Math.round((r.plan.done / r.plan.total) * 100) : 0;
          const when = [r.planned_quarter ? quarterLabel(r.planned_quarter) : "", r.planned_sprint].filter(Boolean).join(" · ");
          return (
            <li key={r.id}>
              <Link href={`/product-one/portal/${r.id}`} className="req-card">
                <div className="req-card-top">
                  <span className="row-title">
                    <span className="key">{r.key}</span> {r.title}
                  </span>
                  <span className={`pill status-${statusClass(r.status)}`}>{r.status}</span>
                </div>
                <div className="req-card-meta">
                  <span>{when || "Not planned yet"}</span>
                  {r.plan && (
                    <span>
                      {r.plan.done} of {r.plan.total} tasks done
                    </span>
                  )}
                </div>
                {r.plan && r.plan.total > 0 && (
                  <span className="bar bar-thin">
                    <span style={{ width: `${pct}%` }} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
