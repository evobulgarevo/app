"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { initiativePoints, nextQuarters, quarterLabel, statusClass, useQuarterNames, useRequests, useWork } from "@/lib/board";
import { QuickAdd, TitleDialog } from "@/components/ui";

const POOL = "pool";
const CLOSED = ["Done", "Declined"];

// One row on the roadmap: an initiative (our own work) or a client request.
type Entry = {
  kind: "initiative" | "request";
  id: string;
  key: string;
  title: string;
  status: string;
  quarter: string;
  rank: number | null;
  href: string;
  shared: boolean;
  progress: string;
  points: number;
  done: number; // tasks done, for initiatives
  total: number; // tasks in all, for initiatives
};
type Drop = { list: string; index: number };

const byRank = (a: Entry, b: Entry) =>
  (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) || a.key.localeCompare(b.key, undefined, { numeric: true });

// Roadmap: everything not planned for the next two quarters waits on the left,
// in priority order. Drag into a quarter, or up and down to set priority.
// The order is saved, so everyone sees the same plan.
export default function RoadmapPage() {
  const work = useWork();
  const reqs = useRequests();
  const quarters = useMemo(() => nextQuarters(2), []);
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const qn = useQuarterNames();
  const [renamingQ, setRenamingQ] = useState<string | null>(null);

  const entries = useMemo(() => {
    const out: Entry[] = [];
    for (const i of work.items) {
      if (i.type !== "initiative") continue;
      const tasks = work.items.filter((t) => t.parent_id === i.id && t.type === "issue");
      out.push({
        kind: "initiative",
        id: i.id,
        key: i.key,
        title: i.title,
        status: i.status,
        quarter: i.quarter,
        rank: i.rank,
        href: `/product-one/work?item=${i.id}`,
        shared: i.is_public,
        progress: `${tasks.filter((t) => t.status === "Done").length}/${tasks.length}`,
        points: initiativePoints(i.id, work.items).total,
        done: tasks.filter((t) => t.status === "Done").length,
        total: tasks.length,
      });
    }
    // Client requests that are still open and not already covered by an initiative.
    for (const r of reqs.rows) {
      if (r.origin !== "client" || r.initiative_id || CLOSED.includes(r.status)) continue;
      out.push({
        kind: "request",
        id: r.id,
        key: r.key,
        title: r.title,
        status: r.status,
        quarter: r.quarter ?? "",
        rank: r.rank,
        href: `/product-one/requests?id=${r.id}`,
        shared: true,
        progress: r.status,
        points: r.points ?? 0,
        done: r.status === "Done" ? 1 : 0,
        total: 0,
      });
    }
    return out.sort(byRank);
  }, [work.items, reqs.rows]);

  const listOf = (list: string) => (list === POOL ? entries.filter((e) => !quarters.includes(e.quarter)) : entries.filter((e) => e.quarter === list));

  function save(e: Entry, patch: { rank?: number; quarter?: string }) {
    if (e.kind === "initiative") work.update(e.id, patch);
    else reqs.update(e.id, patch);
  }

  function overRow(ev: React.DragEvent, list: string, index: number) {
    ev.preventDefault();
    ev.stopPropagation();
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const at = ev.clientY > r.top + r.height / 2 ? index + 1 : index;
    if (drop?.list !== list || drop.index !== at) setDrop({ list, index: at });
  }

  function overList(ev: React.DragEvent, list: string, length: number) {
    ev.preventDefault();
    if (drop?.list !== list) setDrop({ list, index: length });
  }

  function finish(ev: React.DragEvent) {
    ev.preventDefault();
    const id = dragId ?? ev.dataTransfer.getData("text/plain");
    const target = drop;
    setDragId(null);
    setDrop(null);
    const moved = entries.find((x) => x.id === id);
    if (!moved || !target) return;

    const original = listOf(target.list);
    const rest = original.filter((x) => x.id !== id);
    const from = original.findIndex((x) => x.id === id);
    const index = from >= 0 && from < target.index ? target.index - 1 : target.index;
    const before = rest[index - 1];
    const after = rest[index];
    const lo = before?.rank ?? (after?.rank != null ? after.rank - 2000 : 0);
    const hi = after?.rank ?? lo + 2000;
    const mid = (lo + hi) / 2;
    const patch: { rank?: number; quarter?: string } = { rank: mid };
    if (target.list !== POOL) patch.quarter = target.list;
    else if (quarters.includes(moved.quarter)) patch.quarter = "";
    if (patch.quarter === moved.quarter) delete patch.quarter;

    if (lo < mid && mid < hi) {
      save(moved, patch);
      return;
    }
    // No room between the neighbours: renumber the whole list in its new order.
    const order = [...rest.slice(0, index), moved, ...rest.slice(index)];
    const base = Math.min(...order.map((x) => x.rank ?? 0));
    order.forEach((x, i) => {
      const rank = base + i * 1000;
      if (x.id === moved.id) save(x, { ...patch, rank });
      else if (x.rank !== rank) save(x, { rank });
    });
  }

  function row(e: Entry, list: string, index: number, wide: boolean) {
    const marker = drop?.list === list ? drop.index : -1;
    const last = index === listOf(list).length - 1;
    return (
      <li
        key={e.id}
        className={`rm-row ${dragId === e.id ? "dragging" : ""} ${marker === index ? "drop-before" : ""} ${marker === index + 1 && last ? "drop-after" : ""} ${
          e.status === "Done" ? "is-done" : ""
        }`}
        draggable
        onDragStart={(ev) => {
          ev.dataTransfer.setData("text/plain", e.id);
          ev.dataTransfer.effectAllowed = "move";
          setDragId(e.id);
        }}
        onDragEnd={() => {
          setDragId(null);
          setDrop(null);
        }}
        onDragOver={(ev) => overRow(ev, list, index)}
        onDrop={finish}
      >
        {wide ? (
          // In a quarter: two lines, so the plan reads at a glance.
          <Link href={e.href} className="rm-card" draggable={false}>
            <span className="rm-rank">{index + 1}</span>
            <span className="rm-card-body">
              <span className="rm-line">
                <Kind kind={e.kind} />
                <span className="rm-card-title">{e.title}</span>
                <span className={`rm-state status-${statusClass(e.status)}`}>{e.status}</span>
              </span>
              <span className="rm-sub">
                <span className="key">{e.key}</span>
                <span>{e.kind === "initiative" ? `${e.done} of ${e.total} tasks done` : "Client request"}</span>
                {e.points > 0 && <span>{e.points} pts</span>}
                {e.kind === "initiative" && e.total > 0 && (
                  <span className="bar bar-thin rm-bar">
                    <span style={{ width: `${Math.round((e.done / e.total) * 100)}%` }} />
                  </span>
                )}
              </span>
            </span>
          </Link>
        ) : (
          <Link href={e.href} className="slim-item rm-item" draggable={false}>
            <span className="rm-rank">{index + 1}</span>
            <Kind kind={e.kind} />
            <span className="key">{e.key}</span>
            <span className="slim-title">{e.title}</span>
            <span className="slim-count">{e.quarter && !quarters.includes(e.quarter) ? qn.label(e.quarter) : e.kind === "initiative" ? e.progress : ""}</span>
          </Link>
        )}
      </li>
    );
  }

  function list(id: string, wide: boolean) {
    const items = listOf(id);
    return (
      <ol className={`slim-list rm-list ${drop?.list === id ? "drop" : ""}`}>
        {items.map((e, i) => row(e, id, i, wide))}
        {items.length === 0 && <li className={`rm-empty ${drop?.list === id ? "drop-before" : ""}`}>Drag initiatives or requests here</li>}
      </ol>
    );
  }

  return (
    <div className="ini">
      <aside className="ini-side" aria-label="Not planned yet">
        <div className="ini-side-head">
          <h1>Roadmap</h1>
          <p className="rm-side-sub">Not planned yet, by priority</p>
        </div>
        <QuickAdd placeholder="New initiative" label="New initiative title" onAdd={(t) => work.create("initiative", t, null, "")} />
        <div className="rm-pool" onDragOver={(ev) => overList(ev, POOL, listOf(POOL).length)} onDrop={finish}>
          {list(POOL, false)}
        </div>
        <div className="legend">
          <span>
            <Kind kind="initiative" /> Initiative
          </span>
          <span>
            <Kind kind="request" /> Client request
          </span>
        </div>
      </aside>

      <section className="ini-main rm-main">
        {(work.error || reqs.error) && <p className="error">{work.error || reqs.error}</p>}
        <p className="subtle rm-hint">Drag from the left into a quarter, and up or down to set priority. The order is saved for everyone.</p>
        <div className="rm-quarters">
          {quarters.map((q, i) => {
            const items = listOf(q);
            const pts = items.reduce((s, e) => s + e.points, 0);
            const tasksAll = items.reduce((s, e) => s + e.total, 0);
            const tasksDone = items.reduce((s, e) => s + (e.kind === "initiative" ? e.done : 0), 0);
            const nIni = items.filter((e) => e.kind === "initiative").length;
            const nReq = items.length - nIni;
            return (
              <section
                key={q}
                className={`rm-quarter ${drop?.list === q ? "drop" : ""}`}
                aria-label={qn.label(q)}
                onDragOver={(ev) => overList(ev, q, items.length)}
                onDrop={finish}
              >
                <header className="rm-quarter-head">
                  <button type="button" className="rm-q-name" title="Rename this quarter" onClick={() => setRenamingQ(q)}>
                    <h2>{qn.label(q)}</h2>
                    <span className="rm-q-edit" aria-hidden="true">✎</span>
                  </button>
                  <span className="rm-when">
                    {i === 0 ? "This quarter" : "Next quarter"}
                    {qn.names[q] ? ` · ${quarterLabel(q)}` : ""}
                  </span>
                </header>
                <div className="rm-summary">
                  <span>
                    <strong>{nIni}</strong> {nIni === 1 ? "initiative" : "initiatives"}
                  </span>
                  <span>
                    <strong>{nReq}</strong> client {nReq === 1 ? "request" : "requests"}
                  </span>
                  <span>
                    <strong>{pts}</strong> points
                  </span>
                  <span className="rm-summary-progress">
                    <span className="bar bar-thin">
                      <span style={{ width: `${tasksAll ? Math.round((tasksDone / tasksAll) * 100) : 0}%` }} />
                    </span>
                    {tasksDone} of {tasksAll} tasks done
                  </span>
                </div>
                {list(q, true)}
                <div className="rm-drop-space" aria-hidden="true">
                  {dragId && items.length > 0 ? "Drop anywhere in this column" : ""}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      {renamingQ && (
        <TitleDialog title={qn.label(renamingQ)} onSave={(t) => qn.rename(renamingQ, t)} onClose={() => setRenamingQ(null)} />
      )}
    </div>
  );
}

// Same round dot for both: purple for an initiative, green for a client request.
function Kind({ kind }: { kind: "initiative" | "request" }) {
  return kind === "initiative" ? (
    <span className="kind-ini" title="Initiative" aria-label="Initiative" />
  ) : (
    <span className="origin-dot is-client" title="Client request" aria-label="Client request" />
  );
}
