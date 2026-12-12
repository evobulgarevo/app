"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { REQUEST_STATUSES, RequestRow, Sprint, WorkItem, byKey, quarterLabel, statusClass, useRequests, useSprints, useWork } from "@/lib/board";
import { QuickAdd, SavedArea, SprintPicker, TitleDialog } from "@/components/ui";
import Drawer from "@/components/Drawer";
import { TaskPanel, TaskRows } from "@/components/TaskPanel";

type Tab = "review" | "open" | "closed";
const TAB_LABEL: Record<Tab, string> = { review: "To review", open: "In flight", closed: "Closed" };
const LIST_LIMIT = 10;

function tabOf(r: RequestRow): Tab {
  if (r.status === "Submitted" || r.status === "Under review") return "review";
  if (r.status === "Done" || r.status === "Declined") return "closed";
  return "open";
}

// Requests: a slim list on the left, the chosen request in the middle, and the
// same task drawer as Initiatives for the work behind it.
export default function RequestsPage() {
  const reqs = useRequests();
  const work = useWork();
  const sprintsApi = useSprints();
  const [tab, setTab] = useState<Tab>("review");
  const [openId, setOpenId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [renaming, setRenaming] = useState<WorkItem | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);

  // Open a request from a link such as /requests?id=<id>.
  useEffect(() => {
    setLinkId(new URLSearchParams(window.location.search).get("id"));
  }, []);
  useEffect(() => {
    if (!linkId || !reqs.loaded) return;
    const r = reqs.rows.find((x) => x.id === linkId);
    setLinkId(null);
    if (r) {
      setTab(tabOf(r));
      setOpenId(r.id);
    }
  }, [linkId, reqs.loaded, reqs.rows]);

  const items = work.items;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const initiatives = useMemo(() => items.filter((i) => i.type === "initiative").sort(byKey), [items]);
  const counts = { review: 0, open: 0, closed: 0 };
  for (const r of reqs.rows) counts[tabOf(r)]++;
  const rows = reqs.rows.filter((r) => tabOf(r) === tab);
  const selected = reqs.rows.find((r) => r.id === openId) ?? (!openId ? rows[0] : undefined);
  const task = taskId ? byId.get(taskId) ?? null : null;

  const selIndex = rows.findIndex((r) => r.id === selected?.id);
  const shown = showAll || rows.length <= LIST_LIMIT ? rows : rows.slice(0, LIST_LIMIT);
  if (!showAll && selIndex >= LIST_LIMIT) shown.push(rows[selIndex]);
  const hidden = rows.length - shown.length;

  function pick(id: string) {
    setOpenId(id);
    setTaskId(null);
  }

  async function removeItem(item: WorkItem) {
    const n = items.filter((i) => i.parent_id === item.id).length;
    const what = item.type === "issue" ? "task" : "subtask";
    if (!window.confirm(n > 0 ? `Delete this ${what} and the ${n} item(s) under it?` : `Delete this ${what}?`)) return;
    if (item.id === taskId) setTaskId(null);
    await work.remove(item.id);
  }

  const patchItem = (id: string, p: Partial<WorkItem>) => work.update(id, p);

  return (
    <div className="ini">
      <aside className="ini-side" aria-label="Requests">
        <div className="ini-side-head">
          <h1>Requests</h1>
        </div>
        <div className="tabs tabs-full tabs-small" role="tablist" aria-label="Show">
          {(["review", "open", "closed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? "tab active" : "tab"}
              onClick={() => {
                setTab(t);
                setOpenId(null);
                setTaskId(null);
                setShowAll(false);
              }}
            >
              {TAB_LABEL[t]}
              {counts[t] > 0 && <span className="tab-count">{counts[t]}</span>}
            </button>
          ))}
        </div>

        {reqs.loaded && rows.length === 0 && <p className="empty slim-empty">{tab === "review" ? "Nothing to review." : "Nothing here."}</p>}

        <ul className="slim-list">
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" className={`slim-item ${selected?.id === r.id ? "active" : ""}`} onClick={() => pick(r.id)}>
                <span className={`origin-dot ${r.origin === "client" ? "is-client" : "is-internal"}`} title={r.origin === "client" ? "Client request" : "Internal request"} />
                <span className="slim-title">{r.title}</span>
                <span className={`dot status-${statusClass(r.status)}`} title={r.status} />
              </button>
            </li>
          ))}
        </ul>
        {rows.length > LIST_LIMIT && (
          <button type="button" className="slim-more" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show ${hidden} more`}
          </button>
        )}
      </aside>

      <section className="ini-main">
        {reqs.error && <p className="error">{reqs.error}</p>}
        {selected ? (
          <RequestView
            key={selected.id}
            row={selected}
            initiatives={initiatives}
            items={items}
            columns={work.columns}
            sprints={sprintsApi.sprints}
            openTaskId={taskId}
            onOpenTask={(id) => setTaskId(taskId === id ? null : id)}
            onPatch={(p) => reqs.update(selected.id, p)}
            onItemPatch={patchItem}
            onAddTask={(title, parentId) => work.create("issue", title, parentId)}
          />
        ) : (
          reqs.loaded && (
            <div className="empty-state">
              <h2>No request selected</h2>
              <p>Clients send requests from their view. Pick one on the left to review, plan, and update it.</p>
            </div>
          )
        )}
      </section>

      <Drawer open={!!task} onClose={() => setTaskId(null)} label="Task" contentKey={task?.id}>
        {task && (
          <TaskPanel
            task={task}
            initiative={task.parent_id ? byId.get(task.parent_id) : undefined}
            subtasks={items.filter((i) => i.parent_id === task.id).sort(byKey)}
            columns={work.columns}
            sprints={sprintsApi.sprints}
            onClose={() => setTaskId(null)}
            onPatch={patchItem}
            onAddSubtask={(title) => work.create("subtask", title, task.id)}
            onRemove={removeItem}
            onRename={setRenaming}
          />
        )}
      </Drawer>

      {renaming && <TitleDialog title={renaming.title} onSave={(t) => work.update(renaming.id, { title: t })} onClose={() => setRenaming(null)} />}
    </div>
  );
}

function RequestView({
  row,
  initiatives,
  items,
  columns,
  sprints,
  openTaskId,
  onOpenTask,
  onPatch,
  onItemPatch,
  onAddTask,
}: {
  row: RequestRow;
  initiatives: WorkItem[];
  items: WorkItem[];
  columns: string[];
  sprints: Sprint[];
  openTaskId: string | null;
  onOpenTask: (id: string) => void;
  onPatch: (p: Partial<RequestRow>) => void;
  onItemPatch: (id: string, p: Partial<WorkItem>) => void;
  onAddTask: (title: string, parentId: string) => Promise<unknown>;
}) {
  const client = row.origin === "client";
  const who = row.profiles?.name || row.profiles?.email || "Unknown";
  const linked = row.initiative_id ? items.find((t) => t.id === row.initiative_id) : undefined;
  const tasks = linked ? items.filter((t) => t.parent_id === linked.id && t.type === "issue").sort(byKey) : [];
  const done = tasks.filter((t) => t.status === "Done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const shown = tasks.filter((t) => t.is_public).length;

  return (
    <article className="doc">
      <div className="doc-bar">
        <select
          className={`pill-select status-${statusClass(row.status)}`}
          value={row.status}
          onChange={(e) => onPatch({ status: e.target.value })}
          aria-label="Status"
        >
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <SprintPicker
          value={row.sprint_id}
          sprints={sprints}
          label="Sprint"
          onChange={(id) => onPatch({ sprint_id: id, status: id && row.status === "Submitted" ? "Planned" : row.status })}
        />
        <span className="spacer" />
        <select className="plain-select" value={row.origin} onChange={(e) => onPatch({ origin: e.target.value as RequestRow["origin"] })} aria-label="Source">
          <option value="client">From a client</option>
          <option value="internal">Internal</option>
        </select>
      </div>

      <h2 className="doc-title">
        <span className="key key-title">{row.key}</span>
        {row.title}
      </h2>
      <p className="subtle">
        <span className={client ? "text-client" : "text-internal"}>{client ? "Client request" : "Internal request"}</span> from {who} ·{" "}
        {new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
      </p>
      <p className="doc-text doc-quote">{row.description || "No description."}</p>

      <section className="section">
        <div className="section-head">
          <h3>Work</h3>
          {linked && tasks.length > 0 && (
            <span className="count">
              {done} of {tasks.length} done
            </span>
          )}
        </div>
        <div className="field-row">
          <span className="label">Initiative</span>
          <select className="plain-select" value={row.initiative_id ?? ""} onChange={(e) => onPatch({ initiative_id: e.target.value || null })} aria-label="Initiative">
            <option value="">Not linked yet</option>
            {initiatives.map((i) => (
              <option key={i.id} value={i.id}>
                {i.key} · {i.title}
              </option>
            ))}
          </select>
          {linked && (
            <>
              <span className="subtle field-note">{linked.quarter ? quarterLabel(linked.quarter) : "No quarter"}</span>
              <Link href={`/work?item=${linked.id}`} className="link field-note">
                Open
              </Link>
            </>
          )}
        </div>
        {linked && (
          <>
            {tasks.length > 0 && (
              <span className="bar bar-thin">
                <span style={{ width: `${pct}%` }} />
              </span>
            )}
            <TaskRows tasks={tasks} items={items} columns={columns} openTaskId={openTaskId} onOpenTask={onOpenTask} onPatch={onItemPatch} />
            <QuickAdd placeholder={`Add a task to ${linked.title}`} label="New task title" onAdd={(title) => onAddTask(title, linked.id)} />
          </>
        )}
        {!linked && <p className="empty">Link an initiative to plan the work and show progress to the client.</p>}
      </section>

      <section className="section client-box">
        <div className="section-head">
          <h3>What the client sees</h3>
        </div>
        {linked && (
          <label className="switch-row">
            <input type="checkbox" checked={linked.is_public} onChange={(e) => onItemPatch(linked.id, { is_public: e.target.checked })} />
            <span>
              Share the plan: quarter, progress, and {shown} visible task{shown === 1 ? "" : "s"}. Choose which tasks in each task&rsquo;s drawer.
            </span>
          </label>
        )}
        <SavedArea value={row.public_update} placeholder="Write an update for the client…" label="Update for the client" onSave={(v) => onPatch({ public_update: v })} />
        <p className="subtle">Status, sprint, and plan changes appear on their timeline automatically.</p>
      </section>

      <details className="fold">
        <summary>
          Internal notes<span className="fold-note">Never shown to clients</span>
        </summary>
        <div className="fold-body">
          <SavedArea value={row.internal_notes} placeholder="Notes for the team" label="Internal notes" onSave={(v) => onPatch({ internal_notes: v })} />
        </div>
      </details>
    </article>
  );
}
