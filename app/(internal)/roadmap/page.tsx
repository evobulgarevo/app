"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { initiativePoints, WorkItem, byRank, quarterLabel, statusClass, useWork } from "@/lib/board";
import { QuickAdd } from "@/components/ui";

// This quarter and the next.
function nextQuarters(n: number) {
  const d = new Date();
  let y = d.getFullYear();
  let q = Math.floor(d.getMonth() / 3) + 1;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${y}-Q${q}`);
    q += 1;
    if (q > 4) {
      q = 1;
      y += 1;
    }
  }
  return out;
}

const POOL = "pool";
type Drop = { list: string; index: number };

// Roadmap: every initiative not planned for the next two quarters sits on the left,
// in priority order. Drag one into a quarter, or up and down to change its priority.
// The order is saved, so everyone sees the same plan after a refresh.
export default function RoadmapPage() {
  const work = useWork();
  const quarters = useMemo(() => nextQuarters(2), []);
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byRank), [work.items]);
  const listOf = (list: string) =>
    list === POOL ? initiatives.filter((i) => !quarters.includes(i.quarter)) : initiatives.filter((i) => i.quarter === list);

  function progress(item: WorkItem) {
    const tasks = work.items.filter((i) => i.parent_id === item.id && i.type === "issue");
    const done = tasks.filter((i) => i.status === "Done").length;
    return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }

  // Where the pointer is: before or after the card under it.
  function overCard(e: React.DragEvent, list: string, index: number) {
    e.preventDefault();
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = e.clientY > r.top + r.height / 2 ? index + 1 : index;
    if (drop?.list !== list || drop.index !== at) setDrop({ list, index: at });
  }

  function overList(e: React.DragEvent, list: string, length: number) {
    e.preventDefault();
    if (drop?.list !== list) setDrop({ list, index: length });
  }

  function finish(e: React.DragEvent) {
    e.preventDefault();
    const id = dragId ?? e.dataTransfer.getData("text/plain");
    const target = drop;
    setDragId(null);
    setDrop(null);
    const item = initiatives.find((x) => x.id === id);
    if (!item || !target) return;

    // Neighbours in the target list, without the card being moved.
    const rest = listOf(target.list).filter((x) => x.id !== id);
    const original = listOf(target.list);
    const from = original.findIndex((x) => x.id === id);
    const index = from >= 0 && from < target.index ? target.index - 1 : target.index;
    const before = rest[index - 1];
    const after = rest[index];
    const lo = before?.rank ?? (after?.rank != null ? after.rank - 2000 : 0);
    const hi = after?.rank ?? lo + 2000;
    const rank = (lo + hi) / 2;

    const patch: Partial<WorkItem> = { rank };
    if (target.list !== POOL) patch.quarter = target.list;
    else if (quarters.includes(item.quarter)) patch.quarter = "";
    if (patch.quarter === item.quarter) delete patch.quarter;
    if (item.rank === rank && !("quarter" in patch)) return;
    work.update(item.id, patch);
  }

  function card(item: WorkItem, list: string, index: number, compact: boolean) {
    const p = progress(item);
    const pts = initiativePoints(item.id, work.items).total;
    const marker = drop?.list === list ? drop.index : -1;
    return (
      <li
        key={item.id}
        className={`rcard ${compact ? "rcard-compact" : ""} ${item.status === "Done" ? "is-done" : ""} ${dragId === item.id ? "dragging" : ""} ${
          marker === index ? "drop-before" : ""
        } ${marker === index + 1 && index === listOf(list).length - 1 ? "drop-after" : ""}`}
        draggable
        onDragStart={(ev) => {
          ev.dataTransfer.setData("text/plain", item.id);
          ev.dataTransfer.effectAllowed = "move";
          setDragId(item.id);
        }}
        onDragEnd={() => {
          setDragId(null);
          setDrop(null);
        }}
        onDragOver={(e) => overCard(e, list, index)}
        onDrop={finish}
      >
        <span className="rcard-rank" aria-label={`Priority ${index + 1}`}>
          {index + 1}
        </span>
        <div className="rcard-body">
          <Link href={`/work?item=${item.id}`} className="rcard-link" draggable={false}>
            <span className="key-sup">{item.key}</span>
            <span className="rcard-title">{item.title}</span>
          </Link>
          <span className="rcard-meta">
            <span className={`dot status-${statusClass(item.status)}`} title={item.status} />
            {item.status}
            {compact && item.quarter && !quarters.includes(item.quarter) && <> · {quarterLabel(item.quarter)}</>}
            {!compact && (
              <>
                {" "}
                · {p.done}/{p.total} tasks{pts ? ` · ${pts} pts` : ""}
              </>
            )}
            {item.is_public && <span className="text-client"> · Shared</span>}
          </span>
          {!compact && (
            <span className="bar bar-thin">
              <span style={{ width: `${p.pct}%` }} />
            </span>
          )}
        </div>
        <span className="rcard-grip" aria-hidden="true">
          ⋮⋮
        </span>
      </li>
    );
  }

  function column(list: string, title: string, sub: string, compact: boolean) {
    const items = listOf(list);
    return (
      <section
        key={list}
        aria-label={title}
        className={`rlane ${list === POOL ? "rlane-pool" : ""} ${drop?.list === list ? "drop" : ""}`}
        onDragOver={(e) => overList(e, list, items.length)}
        onDrop={finish}
      >
        <header className="rlane-head">
          <h2>{title}</h2>
          <span className="count">{items.length}</span>
          <span className="rlane-sub">{sub}</span>
        </header>
        <ol className="rlane-cards">
          {items.map((item, i) => card(item, list, i, compact))}
          {items.length === 0 && <li className={`rlane-empty ${drop?.list === list ? "drop-before" : ""}`}>Drag initiatives here</li>}
        </ol>
        <QuickAdd
          placeholder="Add initiative"
          label={`New initiative in ${title}`}
          className="quick-add-small"
          onAdd={(t) => work.create("initiative", t, null, list === POOL ? "" : list)}
        />
      </section>
    );
  }

  return (
    <div className="page page-wide">
      <header className="page-header">
        <h1>Roadmap</h1>
        <p className="subtle">
          Drag initiatives into a quarter, and up or down to set priority. The order is saved for everyone. Clients see the quarter of initiatives you share.
        </p>
      </header>

      {work.error && <p className="error">{work.error}</p>}

      <div className="rmap">
        {column(POOL, "Initiatives", "Not planned yet, by priority", true)}
        {quarters.map((q, i) => column(q, quarterLabel(q), i === 0 ? "This quarter" : "Next quarter", false))}
      </div>
    </div>
  );
}
