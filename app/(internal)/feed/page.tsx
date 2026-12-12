"use client";

import { useMemo } from "react";
import { feedEntries, statusClass, useBoard } from "@/lib/board";

function when(iso: string) {
  if (!iso) return "Earlier";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function FeedPage() {
  const board = useBoard();
  const entries = useMemo(() => feedEntries(board.initiatives), [board.initiatives]);

  return (
    <>
      <h1 className="page-title">Feed</h1>

      {board.loaded && entries.length === 0 && (
        <p className="muted-line">Nothing logged yet. Add an initiative to see it here.</p>
      )}

      <ul className="feed">
        {entries.map((e) => (
          <li key={`${e.kind}-${e.id}`} className="feed-item">
            <div className="line">
              <span className="key">{e.key}</span>
              <span className="item-title">{e.title}</span>
              <span className={`pill pill-${statusClass(e.status)}`}>{e.status}</span>
            </div>
            <div className="feed-meta">
              {e.kind}
              {e.parentKey ? ` of ${e.parentKey}` : ""} · {e.priority} · {e.assignee || "Unassigned"} · {when(e.at)}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
