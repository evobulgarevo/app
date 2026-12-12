"use client";

import Link from "next/link";
import { quarterLabel, statusClass, usePortalRequests } from "@/lib/board";

export default function MyRequestsPage() {
  const { rows, loaded, error } = usePortalRequests();

  return (
    <>
      <div className="portal-head">
        <h1 className="page-title">My requests</h1>
        <Link href="/portal/new" className="button-link">
          New request
        </Link>
      </div>

      {error && <p className="error">{error}</p>}
      {loaded && rows.length === 0 && <p className="muted-line">You have not submitted any requests yet.</p>}

      <ul className="sub-list">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/portal/${r.id}`} className="sub-row">
              <span className="key">{r.key}</span>
              <span className="row-title">{r.title}</span>
              <span className="row-meta">
                {r.planned_sprint || (r.planned_quarter ? quarterLabel(r.planned_quarter) : "Not planned")}
                {r.plan ? ` · ${r.plan.done}/${r.plan.total} tasks` : ""}
              </span>
              <span className={`pill pill-${statusClass(r.status)}`}>{r.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
