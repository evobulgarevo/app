"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { REQUEST_STATUSES, RequestRow, WorkItem, byKey, laneName, quarterLabel, sprintRange, statusClass, upcomingSprints, useRequests, useSprints, useWork } from "@/lib/board";
import { PointsPicker, QuickAdd, SavedArea, SprintPicker, TitleDialog } from "@/components/ui";
import Drawer from "@/components/Drawer";
import { Brief } from "@/components/Brief";
import { TaskPanel, TaskRows } from "@/components/TaskPanel";

const CLOSED = ["Done", "Declined"];

type Renaming = { kind: "request"; id: string; title: string } | { kind: "item"; item: WorkItem };

// Requests look and work exactly like initiatives. The difference is where
// they come from: a client (green) or the team (blue).
export default function RequestsPage() {
  const params = useSearchParams();
  const reqs = useRequests();
  const work = useWork();
  const sprintsApi = useSprints();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [renaming, setRenaming] = useState<Renaming | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);

  useEffect(() => {
    setLinkId(params.get("id"));
  }, [params]);
  useEffect(() => {
    if (!linkId || !reqs.loaded) return;
    const r = reqs.rows.find((x) => x.id === linkId);
    setLinkId(null);
    if (r) {
      setSelectedId(r.id);
      if (CLOSED.includes(r.status)) setShowClosed(true);
    }
  }, [linkId, reqs.loaded, reqs.rows]);

  const items = work.items;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const initiatives = useMemo(() => items.filter((i) => i.type === "initiative").sort(byKey), [items]);

  // Waiting first, then the rest of the open ones; closed ones are tucked away.
  const rank = (r: RequestRow) => (r.status === "Submitted" ? 0 : r.status === "Under review" ? 1 : 2);
  const open = reqs.rows.filter((r) => !CLOSED.includes(r.status)).sort((a, b) => rank(a) - rank(b) || b.created_at.localeCompare(a.created_at));
  const closed = reqs.rows.filter((r) => CLOSED.includes(r.status));

  const sel = selectedId ?? open[0]?.id ?? closed[0]?.id ?? null;
  const selected = reqs.rows.find((r) => r.id === sel) ?? null;
  const task = taskId ? byId.get(taskId) ?? null : null;

  // Grouped by what needs doing next.
  const groups = [
    { id: "review", title: "Needs review", list: open.filter((r) => r.status === "Submitted" || r.status === "Under review") },
    { id: "progress", title: "In progress", list: open.filter((r) => r.status === "In progress") },
    { id: "planned", title: "Planned", list: open.filter((r) => r.status === "Planned") },
  ].filter((g) => g.list.length > 0);

  function pick(id: string) {
    setSelectedId(id);
    setTaskId(null);
  }

  async function addRequest(title: string) {
    const id = await reqs.create(title);
    if (id) pick(id);
  }

  async function removeItem(item: WorkItem) {
    const n = items.filter((i) => i.parent_id === item.id).length;
    const what = item.type === "issue" ? "task" : "subtask";
    if (!window.confirm(n > 0 ? `Delete this ${what} and the ${n} item(s) under it?` : `Delete this ${what}?`)) return;
    if (item.id === taskId) setTaskId(null);
    await work.remove(item.id);
  }

  async function removeRequest(r: RequestRow) {
    if (!window.confirm(`Delete ${r.key}? Its client will no longer see it. Linked work is kept.`)) return;
    setSelectedId(null);
    setTaskId(null);
    await reqs.remove(r.id);
  }

  // Adding the first task to a request creates its initiative, named after it.
  async function addTask(r: RequestRow, title: string) {
    let initiativeId = r.initiative_id;
    if (!initiativeId) {
      initiativeId = await work.create("initiative", r.title);
      if (!initiativeId) return;
      reqs.update(r.id, { initiative_id: initiativeId });
    }
    await work.create("issue", title, initiativeId);
  }

  const patchItem = (id: string, p: Partial<WorkItem>) => work.update(id, p);

  function ListItem({ r }: { r: RequestRow }) {
    const client = r.origin === "client";
    return (
      <li>
        <button type="button" className={`slim-item ${sel === r.id ? "active" : ""}`} onClick={() => pick(r.id)}>
          <span className={`origin-dot ${client ? "is-client" : "is-internal"}`} title={client ? "Client request" : "Internal request"} />
          <span className="key">{r.key}</span>
          <span className="slim-title">{r.title}</span>
          {r.status === "Submitted" && <span className="new-dot" title="Waiting for review" />}
        </button>
      </li>
    );
  }

  return (
    <div className="ini">
      <aside className="ini-side" aria-label="Requests">
        <div className="ini-side-head">
          <h1>Requests</h1>
        </div>
        <QuickAdd placeholder="New request" label="New request title" onAdd={addRequest} />

        {groups.map((g) => (
          <div key={g.id} className="slim-group">
            <h2 className="slim-group-title">
              {g.title}
              <span>{g.list.length}</span>
            </h2>
            <ul className="slim-list">
              {g.list.map((r) => (
                <ListItem key={r.id} r={r} />
              ))}
            </ul>
          </div>
        ))}
        {closed.length > 0 && (
          <>
            <button type="button" className="slim-more" onClick={() => setShowClosed(!showClosed)}>
              {showClosed ? "Hide closed" : `Show ${closed.length} closed`}
            </button>
            {showClosed && (
              <ul className="slim-list slim-closed">
                {closed.map((r) => (
                  <ListItem key={r.id} r={r} />
                ))}
              </ul>
            )}
          </>
        )}
        <div className="legend">
          <span>
            <span className="origin-dot is-client" /> Client
          </span>
          <span>
            <span className="origin-dot is-internal" /> Internal
          </span>
        </div>
      </aside>

      <section className="ini-main">
        {(reqs.error || work.error) && <p className="error">{reqs.error || work.error}</p>}
        {reqs.loaded && !selected && (
          <div className="empty-state">
            <h2>No requests yet</h2>
            <p>Clients send requests from their view. You can also log one on the left.</p>
          </div>
        )}
        {selected && (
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
            onAddTask={(title) => addTask(selected, title)}
            onRename={() => setRenaming({ kind: "request", id: selected.id, title: selected.title })}
            onRemove={() => removeRequest(selected)}
          />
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
            onRename={(item) => setRenaming({ kind: "item", item })}
          />
        )}
      </Drawer>

      {renaming && (
        <TitleDialog
          title={renaming.kind === "request" ? renaming.title : renaming.item.title}
          onSave={(t) => (renaming.kind === "request" ? reqs.update(renaming.id, { title: t }) : work.update(renaming.item.id, { title: t }))}
          onClose={() => setRenaming(null)}
        />
      )}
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
  onRename,
  onRemove,
}: {
  row: RequestRow;
  initiatives: WorkItem[];
  items: WorkItem[];
  columns: string[];
  sprints: ReturnType<typeof useSprints>["sprints"];
  openTaskId: string | null;
  onOpenTask: (id: string) => void;
  onPatch: (p: Partial<RequestRow>) => void;
  onItemPatch: (id: string, p: Partial<WorkItem>) => void;
  onAddTask: (title: string) => Promise<unknown>;
  onRename: () => void;
  onRemove: () => void;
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
      <h2 className="doc-title">
        <span className="key-sup">{row.key}</span>
        {row.title}
      </h2>
      <p className="subtle doc-byline">
        <span className={client ? "text-client" : "text-internal"}>{client ? "From a client" : "From the team"}</span> · {who} ·{" "}
        {new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
      </p>
      <div className="doc-fields">
        <div className="field-cell">
          <span className="field-label">Status</span>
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
        </div>
        <div className="field-cell">
          <span className="field-label">Sprint</span>
          <SprintPicker
            value={row.sprint_id}
            sprints={sprints}
            label="Sprint"
            onChange={(id) => onPatch({ sprint_id: id, status: id && row.status === "Submitted" ? "Planned" : row.status })}
          />
        </div>
        <div className="field-cell">
          <span className="field-label">From</span>
          <select
            className={`chip-select origin-chip ${client ? "is-client" : "is-internal"}`}
            value={row.origin}
            onChange={(e) => onPatch({ origin: e.target.value as RequestRow["origin"] })}
            aria-label="Source"
          >
            <option value="client">A client</option>
            <option value="internal">The team</option>
          </select>
        </div>
        <div className="field-cell">
          <span className="field-label">Story points</span>
          <PointsPicker compact value={row.points} onChange={(v) => onPatch({ points: v })} />
        </div>
      </div>

      {(row.status === "Submitted" || row.status === "Under review") && (
        <div className="review-bar">
          <span className="review-text">
            <strong>{row.status === "Submitted" ? "Waiting for review." : "Under review."}</strong> Plan it into a sprint, or decline it.
          </span>
          <span className="review-actions">
            {upcomingSprints(sprints).map((s, i, all) => (
              <button
                key={s.id}
                type="button"
                className="btn btn-small btn-primary-soft"
                title={`${s.name} · ${sprintRange(s)}`}
                onClick={() => onPatch({ sprint_id: s.id, status: "Planned" })}
              >
                {laneName(s, i, all[0])}
              </button>
            ))}
            {row.status === "Submitted" && (
              <button type="button" className="btn btn-small" onClick={() => onPatch({ status: "Under review" })}>
                Review later
              </button>
            )}
            <button type="button" className="btn btn-small btn-ghost" onClick={() => onPatch({ status: "Declined" })}>
              Decline
            </button>
          </span>
        </div>
      )}

      <Brief kind="request" className="doc-brief" value={row.description} onSave={(v) => onPatch({ description: v })} />

      <section className="section">
        <div className="section-head">
          <h3>Tasks</h3>
          <span className="count">
            {done} of {tasks.length} done
          </span>
          <span className="spacer" />
          {linked && (
            <Link href={`/product-one/work?item=${linked.id}`} className="link section-link" title="Open the initiative these tasks belong to">
              Open initiative
            </Link>
          )}
          <select
            className={`chip-select ${linked ? "has-value" : ""}`}
            value={row.initiative_id ?? ""}
            onChange={(e) => onPatch({ initiative_id: e.target.value || null })}
            aria-label="Initiative"
            title="The initiative that holds this request's tasks"
          >
            <option value="">No initiative</option>
            {initiatives.map((i) => (
              <option key={i.id} value={i.id}>
                {i.key} · {i.title}
              </option>
            ))}
          </select>
        </div>
        {tasks.length > 0 && (
          <span className="bar bar-thin">
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
        <TaskRows tasks={tasks} items={items} columns={columns} openTaskId={openTaskId} onOpenTask={onOpenTask} onPatch={onItemPatch} />
        <QuickAdd placeholder="Add a task" label="New task title" onAdd={onAddTask} />
      </section>

      <details className="fold" open={client}>
        <summary>
          Client view
          <span className={`fold-note ${linked?.is_public ? "on" : ""}`}>
            {linked?.is_public ? `Plan shared · ${shown} task${shown === 1 ? "" : "s"} visible` : row.public_update ? "Update posted" : "Nothing shared yet"}
          </span>
        </summary>
        <div className="fold-body">
          {linked ? (
            <label className="switch-row">
              <input type="checkbox" checked={linked.is_public} onChange={(e) => onItemPatch(linked.id, { is_public: e.target.checked })} />
              <span>Share the plan: quarter, progress, and the tasks you mark visible in each task&rsquo;s drawer.</span>
            </label>
          ) : (
            <p className="subtle">Add a task to start a plan the client can follow.</p>
          )}
          <SavedArea value={row.public_update} placeholder="Write an update for the client…" label="Update for the client" onSave={(v) => onPatch({ public_update: v })} />
          <p className="subtle">Status, sprint, and plan changes appear on their timeline automatically.</p>
        </div>
      </details>

      <details className="fold">
        <summary>
          Internal notes<span className="fold-note">Never shown to clients</span>
        </summary>
        <div className="fold-body">
          <SavedArea value={row.internal_notes} placeholder="Notes for the team" label="Internal notes" onSave={(v) => onPatch({ internal_notes: v })} />
        </div>
      </details>

      <div className="doc-foot">
        <button type="button" className="btn btn-ghost btn-small" onClick={onRename}>
          Rename
        </button>
        <span className="spacer" />
        <button type="button" className="link-danger" onClick={onRemove}>
          Delete request
        </button>
      </div>
    </article>
  );
}
