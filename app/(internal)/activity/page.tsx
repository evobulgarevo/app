"use client";

import { useMemo } from "react";
import { activity, useDocs, useRequests, useWork } from "@/lib/board";

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ActivityPage() {
  const work = useWork();
  const docs = useDocs();
  const reqs = useRequests();

  const entries = useMemo(
    () => activity(work.items, docs.docs, reqs.rows),
    [work.items, docs.docs, reqs.rows]
  );

  return (
    <>
      <h1 className="page-title">Activity</h1>
      <p className="board-meta">Everything recently added or changed: work, docs, and requests.</p>

      {work.loaded && entries.length === 0 && (
        <p className="muted-line">Nothing yet. Add an epic on the Work page to see it here.</p>
      )}

      <ul className="feed">
        {entries.map((e) => (
          <li key={`${e.kind}-${e.id}`} className="feed-item">
            <div className="line">
              <span className="key">{e.key}</span>
              <span className="item-title">{e.title}</span>
            </div>
            <div className="feed-meta">
              {e.detail} · {when(e.at)}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
