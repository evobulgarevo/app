"use client";

import Link from "next/link";
import { useState } from "react";
import {
  RequestRow,
  WorkItem,
  isCurrent,
  laneName,
  sprintRange,
  statusClass,
  upcomingSprints,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  const m = s / 60;
  if (m < 60) return `${Math.floor(m)}m ago`;
  const h = m / 60;
  if (h < 24) return `${Math.floor(h)}h ago`;
  const d = h / 24;
  if (d < 7) return `${Math.floor(d)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type Filter = "all" | "requests" | "work";

// Home: what needs your attention, how the sprint is going, and what changed.
export default function HomePage() {
  const work = useWork();
  const reqs = useRequests();
  const sprintsApi = useSprints();
  const [filter, setFilter] = useState<Filter>("all");

  const upcoming = upcomingSprints(sprintsApi.sprints);
  const [first, second] = upcoming;
  const byId = new Map(work.items.map((i) => [i.id, i]));
  const waiting = reqs.rows.filter((r) => r.status === "Submitted");

  const tasksIn = (id: string | undefined) => (id ? work.items.filter((i) => i.type !== "initiative" && i.sprint_id === id) : []);
  const firstTasks = tasksIn(first?.id);
  const firstDone = firstTasks.filter((t) => t.status === "Done").length;
  const firstPct = firstTasks.length ? Math.round((firstDone / firstTasks.length) * 100) : 0;
  const secondCount = second ? tasksIn(second.id).length + reqs.rows.filter((r) => r.sprint_id === second.id).length : 0;

  // Plan a request into a sprint. A new request also moves to "Planned".
  function plan(r: RequestRow, sprintId: string) {
    reqs.update(r.id, { sprint_id: sprintId, status: r.status === "Submitted" ? "Planned" : r.status });
  }

  function workLabel(i: WorkItem) {
    if (i.type === "initiative") return "Initiative";
    const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
    if (i.type === "issue") return parent ? `Task in ${parent.title}` : "Task";
    const initiative = parent?.parent_id ? byId.get(parent.parent_id) : undefined;
    return parent ? `Subtask of ${parent.title}${initiative ? ` · ${initiative.title}` : ""}` : "Subtask";
  }

  type Recent = { id: string; key: string; title: string; label: string; kind: "request" | "work"; client: boolean; status: string; at: string; href: string };
  const recent: Recent[] = [
    ...reqs.rows.map((r) => ({
      id: r.id,
      key: r.key,
      title: r.title,
      label: r.origin === "client" ? "Client request" : "Internal request",
      kind: "request" as const,
      client: r.origin === "client",
      status: r.status,
      at: r.updated_at,
      href: `/requests?id=${r.id}`,
    })),
    ...work.items.map((i) => ({
      id: i.id,
      key: i.key,
      title: i.title,
      label: workLabel(i),
      kind: "work" as const,
      client: false,
      status: i.status,
      at: i.updated_at,
      href: `/work?item=${i.id}`,
    })),
  ]
    .filter((r) => filter === "all" || (filter === "requests" ? r.kind === "request" : r.kind === "work"))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 25);

  const loading = !reqs.loaded || !work.loaded;

  return (
    <div className="page">
      <header className="page-header">
        <h1>Home</h1>
        <p className="subtle">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
      </header>

      {(reqs.error || work.error) && <p className="error">{reqs.error || work.error}</p>}

      <div className="stats">
        <Link href="/requests" className={`stat ${waiting.length > 0 ? "stat-attention" : ""}`}>
          <span className="stat-label">Waiting for review</span>
          <span className="stat-value">{waiting.length}</span>
          <span className="stat-note">{waiting.length === 1 ? "request" : "requests"}</span>
        </Link>
        <Link href="/sprints" className="stat">
          <span className="stat-label">{first ? laneName(first, 0, first) : "No sprint yet"}</span>
          <span className="stat-value">
            {firstDone}
            <span className="stat-of">/{firstTasks.length}</span>
          </span>
          <span className="bar">
            <span style={{ width: `${firstPct}%` }} />
          </span>
          <span className="stat-note">{first ? sprintRange(first) : "Create one on Sprints"}</span>
        </Link>
        <Link href="/sprints" className="stat">
          <span className="stat-label">{second ? laneName(second, 1, first) : "Next sprint"}</span>
          <span className="stat-value">{secondCount}</span>
          <span className="stat-note">{second ? `planned · ${sprintRange(second)}` : "Not created yet"}</span>
        </Link>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Needs review</h2>
          {waiting.length > 0 && <span className="count">{waiting.length}</span>}
        </div>
        {!loading && waiting.length === 0 && <p className="empty">You&rsquo;re all caught up. New requests will appear here.</p>}
        <ul className="list">
          {waiting.map((r) => (
            <li key={r.id} className="row">
              <span className={`badge ${r.origin === "client" ? "badge-client" : "badge-internal"}`}>
                {r.origin === "client" ? "Client" : "Internal"}
              </span>
              <Link href={`/requests?id=${r.id}`} className="row-main">
                <span className="row-title">{r.title}</span>
                <span className="row-sub">
                  {r.key} · {r.profiles?.name || r.profiles?.email || "Unknown"} · {ago(r.created_at)}
                </span>
              </Link>
              <div className="row-actions">
                {upcoming.length === 0 && (
                  <Link href="/sprints" className="btn btn-small btn-ghost">
                    Create a sprint
                  </Link>
                )}
                {upcoming.map((s, i) => (
                  <button key={s.id} type="button" className="btn btn-small" onClick={() => plan(r, s.id)}>
                    {laneName(s, i, first)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Recent changes</h2>
          <div className="tabs" role="tablist" aria-label="Show">
            {(["all", "requests", "work"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={filter === f ? "tab active" : "tab"}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? "All" : f === "requests" ? "Requests" : "Work"}
              </button>
            ))}
          </div>
        </div>
        {!loading && recent.length === 0 && <p className="empty">Nothing yet. Start by adding an initiative.</p>}
        <ul className="list">
          {recent.map((r) => (
            <li key={`${r.kind}-${r.id}`}>
              <Link href={r.href} className="row row-link">
                <span className="row-main">
                  <span className="row-title">{r.title}</span>
                  <span className="row-sub">
                    <span className={r.kind === "request" ? (r.client ? "text-client" : "text-internal") : ""}>{r.label}</span> · {r.key}
                  </span>
                </span>
                <span className={`pill status-${statusClass(r.status)}`}>{r.status}</span>
                <span className="row-time">{ago(r.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {first && !isCurrent(first) && (
        <p className="subtle">No sprint is running today. {first.name} starts {sprintRange(first).split(" – ")[0]}.</p>
      )}
    </div>
  );
}
