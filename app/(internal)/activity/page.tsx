"use client";

import Link from "next/link";
import { useState } from "react";
import {
  REQUEST_STATUSES,
  WorkItem,
  currentSprint,
  sprintLabel,
  statusClass,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";
import { SprintPicker } from "@/components/ui";

type View = "all" | "external" | "internal" | "work";

type Row = {
  id: string;
  key: string;
  title: string;
  kind: "request" | "work";
  level: number;
  external: boolean;
  tag: string;
  visibility: string;
  who: string;
  status: string;
  statusOptions: string[];
  sprintId: string | null;
  at: string;
  href: string;
  setStatus: (s: string) => void;
  setSprint: (id: string | null) => void;
};

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "external", label: "External requests" },
  { value: "internal", label: "Internal requests" },
  { value: "work", label: "Work" },
];

export default function ActivityPage() {
  const work = useWork();
  const reqs = useRequests();
  const sprints = useSprints();
  const [view, setView] = useState<View>("all");
  const [sprintFilter, setSprintFilter] = useState("all");
  const [busy, setBusy] = useState(false);

  const now = currentSprint(sprints.sprints);
  const waiting = reqs.rows.filter((r) => r.status === "Submitted").length;

  const byItem = new Map(work.items.map((x) => [x.id, x]));
  // Label a work item by what it is, and which initiative or issue it belongs to.
  function workTag(i: WorkItem) {
    const parent = i.parent_id ? byItem.get(i.parent_id) : undefined;
    if (i.type === "initiative") return "Initiative";
    if (i.type === "issue") return parent ? `Issue · ${parent.key}` : "Issue";
    return parent ? `Subtask · ${parent.key}` : "Subtask";
  }

  const rows: Row[] = [];
  for (const r of reqs.rows) {
    const external = r.origin === "client";
    rows.push({
      id: r.id,
      key: r.key,
      title: r.title,
      kind: "request",
      level: 0,
      external,
      tag: external ? "External request" : "Internal request",
      visibility: "",
      who: r.profiles?.name || r.profiles?.email || "",
      status: r.status,
      statusOptions: REQUEST_STATUSES,
      sprintId: r.sprint_id,
      at: r.updated_at,
      href: `/requests?id=${r.id}`,
      setStatus: (s) => reqs.update(r.id, { status: s }),
      setSprint: (id) => reqs.update(r.id, { sprint_id: id }),
    });
  }
  for (const i of work.items) {
    rows.push({
      id: i.id,
      key: i.key,
      title: i.title,
      kind: "work",
      level: i.type === "initiative" ? 0 : i.type === "issue" ? 1 : 2,
      external: false,
      tag: workTag(i),
      visibility: i.is_public ? "Visible to requesters" : "",
      who: i.assignee,
      status: i.status,
      statusOptions: work.columns,
      sprintId: i.sprint_id,
      at: i.updated_at,
      href: `/work?item=${i.id}`,
      setStatus: (s) => work.update(i.id, { status: s }),
      setSprint: (id) => work.update(i.id, { sprint_id: id }),
    });
  }
  rows.sort((a, b) => b.at.localeCompare(a.at));

  const visible = rows.filter((r) => {
    const viewOk =
      view === "all" ||
      (view === "work" && r.kind === "work") ||
      (view === "external" && r.kind === "request" && r.external) ||
      (view === "internal" && r.kind === "request" && !r.external);
    const sprintOk =
      sprintFilter === "all" || (sprintFilter === "backlog" ? !r.sprintId : r.sprintId === sprintFilter);
    return viewOk && sprintOk;
  });

  async function newSprint() {
    setBusy(true);
    const id = await sprints.create();
    if (id) setSprintFilter(id);
    setBusy(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Activity</h1>
          <p className="board-meta">
            {waiting > 0 ? (
              <>
                <strong className="attention">{waiting} new</strong> waiting for review.
              </>
            ) : (
              "No requests waiting for review."
            )}{" "}
            {now ? `Current sprint: ${sprintLabel(now)}.` : "No sprint is running today."}
          </p>
        </div>
        <button type="button" className="primary" onClick={newSprint} disabled={busy}>
          + New sprint
        </button>
      </div>

      <div className="filters">
        <div className="segmented" role="tablist" aria-label="Show">
          {VIEWS.map((v) => (
            <button
              key={v.value}
              type="button"
              role="tab"
              aria-selected={view === v.value}
              className={view === v.value ? "seg active" : "seg"}
              onClick={() => setView(v.value)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <select value={sprintFilter} onChange={(e) => setSprintFilter(e.target.value)} aria-label="Filter by sprint">
          <option value="all">All sprints</option>
          <option value="backlog">Backlog (no sprint)</option>
          {sprints.sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {sprintLabel(s)}
            </option>
          ))}
        </select>
      </div>

      {(reqs.error || work.error || sprints.error) && (
        <p className="error">{reqs.error || work.error || sprints.error}</p>
      )}

      <ul className="act-list">
        <li className="act-head" aria-hidden="true">
          <span>Item</span>
          <span>Status</span>
          <span>Sprint</span>
        </li>
        {visible.map((r) => (
          <li key={`${r.kind}-${r.id}`} className={`act-row level-${r.level}`}>
            <div className="act-main">
              <div className="act-line">
                <span className="key">{r.key}</span>
                <span className={`tag ${r.kind === "request" ? (r.external ? "tag-external" : "tag-internal") : "tag-work"}`}>
                  {r.tag}
                </span>
                {r.visibility && <span className="tag tag-public">{r.visibility}</span>}
                {r.who && <span className="row-meta">{r.who}</span>}
              </div>
              <Link href={r.href} className="act-title">
                {r.title}
              </Link>
            </div>

            <select
              className={`status status-${statusClass(r.status)}`}
              value={r.status}
              onChange={(e) => r.setStatus(e.target.value)}
              aria-label={`Status for ${r.key}`}
            >
              {r.statusOptions.includes(r.status) ? null : <option value={r.status}>{r.status}</option>}
              {r.statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <SprintPicker
              value={r.sprintId}
              sprints={sprints.sprints}
              label={`Sprint for ${r.key}`}
              onChange={r.setSprint}
            />
          </li>
        ))}
        {visible.length === 0 && (reqs.loaded || work.loaded) && <li className="muted-line">Nothing here yet.</li>}
      </ul>
    </>
  );
}
