"use client";

import { useState } from "react";
import { WorkItem, byKey, currentSprint, sprintLabel, sprintRange, statusClass, useRequests, useSprints, useWork, TYPE_LABEL } from "@/lib/board";
import { SprintPicker } from "@/components/ui";

const BACKLOG = "backlog";

// Sprints: a card for each sprint with its counts, then the chosen sprint's
// contents grouped by initiative. Move any item with its Sprint menu.
export default function SprintsPage() {
  const work = useWork();
  const reqs = useRequests();
  const sprintsApi = useSprints();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = currentSprint(sprintsApi.sprints);
  const sel = picked ?? now?.id ?? BACKLOG;
  const inSel = (sprintId: string | null) => (sel === BACKLOG ? !sprintId : sprintId === sel);

  const kidsOf = (id: string) => work.items.filter((i) => i.parent_id === id).sort(byKey);
  const hasMatch = (i: WorkItem): boolean => inSel(i.sprint_id) || kidsOf(i.id).some(hasMatch);
  const roots = work.items
    .filter((i) => i.type === "initiative" || (i.type === "issue" && !i.parent_id))
    .sort(byKey)
    .filter(hasMatch);

  function countsFor(match: (sprintId: string | null) => boolean) {
    const items = work.items.filter((i) => match(i.sprint_id));
    const tasks = items.filter((i) => i.type !== "initiative");
    return {
      initiatives: items.filter((i) => i.type === "initiative").length,
      issues: items.filter((i) => i.type === "issue").length,
      subtasks: items.filter((i) => i.type === "subtask").length,
      requests: reqs.rows.filter((r) => match(r.sprint_id)).length,
      done: tasks.filter((i) => i.status === "Done").length,
      total: tasks.length,
    };
  }

  const cards = [
    { id: BACKLOG, name: "Backlog", sub: "Not in a sprint", now: false, match: (s: string | null) => !s },
    ...sprintsApi.sprints.map((s) => ({
      id: s.id,
      name: s.name,
      sub: sprintRange(s),
      now: now?.id === s.id,
      match: (sid: string | null) => sid === s.id,
    })),
  ];

  const chosen = sprintsApi.sprints.find((s) => s.id === sel);

  async function newSprint() {
    setBusy(true);
    const id = await sprintsApi.create();
    if (id) setPicked(id);
    setBusy(false);
  }

  async function removeSprint() {
    if (!chosen) return;
    if (!window.confirm(`Remove ${chosen.name}? Its items go back to the backlog.`)) return;
    await sprintsApi.remove(chosen.id);
    setPicked(null);
  }

  function renderNode(item: WorkItem, depth: number): React.ReactNode {
    const children = kidsOf(item.id).filter(hasMatch);
    const inThis = inSel(item.sprint_id);
    return (
      <li key={item.id}>
        <div className={`plan-row ${inThis ? "" : "context"}`} style={{ paddingLeft: 8 + depth * 24 }}>
          <span className={`type-tag type-${item.type}`}>{TYPE_LABEL[item.type]}</span>
          <span className="key">{item.key}</span>
          <span className="row-title">{item.title}</span>
          <span className={`pill pill-${statusClass(item.status)}`}>{item.status}</span>
          <span className="row-meta">{item.assignee || "—"}</span>
          <SprintPicker
            value={item.sprint_id}
            sprints={sprintsApi.sprints}
            label={`Sprint for ${item.key}`}
            onChange={(id) => work.update(item.id, { sprint_id: id })}
          />
        </div>
        {children.length > 0 && <ul className="plan-list">{children.map((c) => renderNode(c, depth + 1))}</ul>}
      </li>
    );
  }

  const requests = reqs.rows.filter((r) => inSel(r.sprint_id));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Sprints</h1>
          <p className="board-meta">Two-week sprints. Pick one to see what is in it, and move items between sprints.</p>
        </div>
        <button type="button" className="primary" onClick={newSprint} disabled={busy}>
          + New sprint
        </button>
      </div>

      {(work.error || reqs.error || sprintsApi.error) && <p className="error">{work.error || reqs.error || sprintsApi.error}</p>}

      <div className="sprint-cards">
        {cards.map((c) => {
          const k = countsFor(c.match);
          const pct = k.total ? Math.round((k.done / k.total) * 100) : 0;
          return (
            <button
              key={c.id}
              type="button"
              className={`sprint-card ${sel === c.id ? "active" : ""}`}
              onClick={() => setPicked(c.id)}
              aria-pressed={sel === c.id}
            >
              <div className="sprint-card-head">
                <span className="sprint-name">{c.name}</span>
                {c.now && <span className="now-badge">Now</span>}
              </div>
              <div className="sprint-range">{c.sub}</div>
              <div className="sprint-counts">
                <span>{k.initiatives} initiatives</span>
                <span>{k.issues} issues</span>
                <span>{k.subtasks} subtasks</span>
                <span>{k.requests} requests</span>
              </div>
              <div className="progress small">
                <div className="progress-bar" style={{ width: `${pct}%` }} />
              </div>
              <div className="sprint-foot">
                {k.done} of {k.total} tasks done
              </div>
            </button>
          );
        })}
      </div>

      <div className="sprint-head">
        <h2 className="block-title">
          {chosen ? `${chosen.name} · ${sprintLabel(chosen)}` : "Backlog"}
        </h2>
        {chosen && (
          <button type="button" className="link" onClick={removeSprint}>
            Remove this sprint
          </button>
        )}
      </div>

      <div className="block">
        <h3 className="block-title">Initiatives, issues, and subtasks</h3>
        {roots.length === 0 && <p className="muted-line">Nothing here. Move items into this sprint from Work or from the lists below.</p>}
        <ul className="plan-list">{roots.map((r) => renderNode(r, 0))}</ul>
        <p className="muted-line">Faded rows are not in this sprint, but have items that are.</p>
      </div>

      <div className="block">
        <h3 className="block-title">
          Requests <span className="count">{requests.length}</span>
        </h3>
        {requests.length === 0 && <p className="muted-line">No requests here.</p>}
        <ul className="list-plain">
          {requests.map((r) => (
            <li key={r.id} className="plan-row">
              <span className={`tag ${r.origin === "client" ? "tag-external" : "tag-internal"}`}>
                {r.origin === "client" ? "External" : "Internal"}
              </span>
              <span className="key">{r.key}</span>
              <span className="row-title">{r.title}</span>
              <span className={`pill pill-${statusClass(r.status)}`}>{r.status}</span>
              <SprintPicker value={r.sprint_id} sprints={sprintsApi.sprints} label={`Sprint for ${r.key}`} onChange={(id) => reqs.update(r.id, { sprint_id: id })} />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
