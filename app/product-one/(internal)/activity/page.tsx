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
import { useMe } from "@/lib/auth";
import { StatusToggle } from "@/components/ui";
import { TaskDrawer } from "@/components/TaskPanel";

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
  const [openId, setOpenId] = useState<string | null>(null);
  const [moreRecent, setMoreRecent] = useState(false);
  const me = useMe();

  const upcoming = upcomingSprints(sprintsApi.sprints);
  const [first, second] = upcoming;
  const byId = new Map(work.items.map((i) => [i.id, i]));
  const waiting = reqs.rows.filter((r) => r.status === "Submitted");
  // Friendly sprint names: This sprint, Next sprint, otherwise the sprint's name.
  const sprintName = new Map(sprintsApi.sprints.map((s) => [s.id, s.name]));
  upcoming.forEach((s, i) => sprintName.set(s.id, laneName(s, i, upcoming[0])));
  const myName = me.name.trim().toLowerCase();
  // Open work assigned to you, in the planned sprints first.
  const upcomingIdx = new Map(upcomingSprints(sprintsApi.sprints).map((s, i) => [s.id, i]));
  const mine = myName
    ? work.items
        .filter((i) => i.type !== "initiative" && i.status !== "Done" && i.assignee.trim().toLowerCase() === myName)
        .sort((a, b) => (upcomingIdx.get(a.sprint_id ?? "") ?? 9) - (upcomingIdx.get(b.sprint_id ?? "") ?? 9) || a.key.localeCompare(b.key, undefined, { numeric: true }))
    : [];

  const tasksIn = (id: string | undefined) => (id ? work.items.filter((i) => i.type === "issue" && i.sprint_id === id) : []);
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
      href: `/product-one/requests?id=${r.id}`,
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
      href: `/product-one/work?item=${i.id}`,
    })),
  ]
    .filter((r) => filter === "all" || (filter === "requests" ? r.kind === "request" : r.kind === "work"))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, moreRecent ? 30 : 8);

  const loading = !reqs.loaded || !work.loaded;

  return (
    <div className="page home">
      <header className="page-header">
        <h1>Home</h1>
        <p className="subtle">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
      </header>

      {(reqs.error || work.error) && <p className="error">{reqs.error || work.error}</p>}

      <div className="stats">
        <Link href="/product-one/requests" className={`stat ${waiting.length > 0 ? "stat-attention" : ""}`}>
          <span className="stat-label">Needs review</span>
          <span className="stat-value">{waiting.length}</span>
          <span className="stat-note">{waiting.length === 1 ? "new request" : "new requests"}</span>
        </Link>
        <Link href="/product-one/sprints" className="stat">
          <span className="stat-label">{first ? laneName(first, 0, first) : "No sprint yet"}</span>
          <span className="stat-value">
            {firstDone}
            <span className="stat-of"> of {firstTasks.length} tasks done</span>
          </span>
          <span className="bar">
            <span style={{ width: `${firstPct}%` }} />
          </span>
          <span className="stat-note">{first ? sprintRange(first) : "Create one on Sprints"}</span>
        </Link>
        <Link href="/product-one/sprints" className="stat">
          <span className="stat-label">{second ? laneName(second, 1, first) : "Next sprint"}</span>
          <span className="stat-value">
            {secondCount}
            <span className="stat-of"> planned</span>
          </span>
          <span className="stat-note">{second ? sprintRange(second) : "Not created yet"}</span>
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
              <span className={`origin-dot ${r.origin === "client" ? "is-client" : "is-internal"}`} title={r.origin === "client" ? "Client request" : "Internal request"} />
              <Link href={`/product-one/requests?id=${r.id}`} className="row-main">
                <span className="row-title">{r.title}</span>
                <span className="row-sub">
                  {r.key} · {r.profiles?.name || r.profiles?.email || "Unknown"} · {ago(r.created_at)}
                </span>
              </Link>
              <div className="row-actions">
                {upcoming.length === 0 && (
                  <Link href="/product-one/sprints" className="btn btn-small btn-ghost">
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

      {mine.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Your tasks</h2>
            <span className="count">{mine.length}</span>
          </div>
          <ul className="tasks" data-drawer-keep>
            {mine.map((t) => {
              const parent = t.parent_id ? byId.get(t.parent_id) : undefined;
              return (
                <li key={t.id} className={`task ${openId === t.id ? "selected" : ""}`}>
                  <div className="task-row">
                    <StatusToggle status={t.status} columns={work.columns} label={t.title} onChange={(s) => work.update(t.id, { status: s })} />
                    <button type="button" className="task-title" onClick={() => setOpenId(openId === t.id ? null : t.id)}>
                      <span className="key">{t.key}</span>
                      {t.title}
                    </button>
                    <span className="task-meta">
                      {parent && (
                        <span className={parent.type === "initiative" ? "epic-chip" : "sub-of"} title={parent.title}>
                          {parent.type === "initiative" ? parent.key : `Subtask of ${parent.key}`}
                        </span>
                      )}
                      <span className="task-sprint">{t.sprint_id ? sprintName.get(t.sprint_id) ?? "" : "Backlog"}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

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
                <span
                  className={
                    r.kind === "request" ? `origin-dot ${r.client ? "is-client" : "is-internal"}` : r.label === "Initiative" ? "kind-ini" : `dot status-${statusClass(r.status)}`
                  }
                  aria-hidden="true"
                />
                <span className="row-main">
                  <span className="row-title">{r.title}</span>
                  <span className="row-sub">
                    <span className={r.kind === "request" ? (r.client ? "text-client" : "text-internal") : ""}>{r.label}</span> · {r.key}
                  </span>
                </span>
                <span className="row-status">{r.status}</span>
                <span className="row-time">{ago(r.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!moreRecent && !loading && (
          <button type="button" className="slim-more" onClick={() => setMoreRecent(true)}>
            Show more
          </button>
        )}
      </section>

      <TaskDrawer work={work} sprints={sprintsApi.sprints} itemId={openId} onClose={() => setOpenId(null)} />

      {first && !isCurrent(first) && (
        <p className="subtle">No sprint is running today. {first.name} starts {sprintRange(first).split(" – ")[0]}.</p>
      )}
    </div>
  );
}
