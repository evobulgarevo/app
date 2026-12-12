"use client";

import Link from "next/link";
import { statusClass, usePortalRequests } from "@/lib/board";

function when(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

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
      {loaded && rows.length === 0 && (
        <p className="muted-line">You have not submitted any requests yet.</p>
      )}

      <ul className="sub-list">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/portal/${r.id}`} className="sub-row">
              <span className="key">{r.key}</span>
              <span className="row-title">{r.title}</span>
              <span className="row-meta">Submitted {when(r.created_at)}</span>
              <span className={`pill pill-${statusClass(r.status)}`}>{r.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
