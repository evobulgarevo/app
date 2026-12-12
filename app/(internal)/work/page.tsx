"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  RequestRow,
  Sprint,
  WorkItem,
  byKey,
  quarterLabel,
  quarterOptions,
  statusClass,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";
import {
  Comments,
  PrioritySelect,
  QuickAdd,
  SavedArea,
  SavedInput,
  SprintPicker,
  StatusSelect,
  StatusToggle,
  TitleDialog,
} from "@/components/ui";

const LOOSE = "__loose";
const LIST_LIMIT = 8;

// Initiatives: a slim list on the left, the chosen initiative in the middle,
// and a drawer on the right for the task you open.
export default function InitiativesPage() {
  const work = useWork();
  const sprintsApi = useSprints();
  const reqs = useRequests();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [renaming, setRenaming] = useState<WorkItem | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);

  const items = work.items;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const kidsOf = (id: string) => items.filter((i) => i.parent_id === id).sort(byKey);
  const initiatives = items.filter((i) => i.type === "initiative").sort(byKey);
  const loose = items.filter((i) => i.type === "issue" && !i.parent_id).sort(byKey);

  // Open an item from a link such as /work?item=<id>.
  useEffect(() => {
    setLinkId(new URLSearchParams(window.location.search).get("item"));
  }, []);
  useEffect(() => {
    if (!linkId || !work.loaded) return;
    const it = byId.get(linkId);
    setLinkId(null);
    if (!it) return;
    if (it.type === "initiative") {
      setSelectedId(it.id);
      return;
    }
    const task = it.type === "issue" ? it : it.parent_id ? byId.get(it.parent_id) : undefined;
    if (!task) return;
    setSelectedId(task.parent_id ?? LOOSE);
    setTaskId(task.id);
  }, [linkId, work.loaded, byId]);

  // Esc closes the drawer.
  useEffect(() => {
    if (!taskId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !renaming) setTaskId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [taskId, renaming]);

  const sel = selectedId ?? initiatives[0]?.id ?? null;
  const selected = sel && sel !== LOOSE ? byId.get(sel) ?? null : null;
  const task = taskId ? byId.get(taskId) ?? null : null;

  // Keep the chosen initiative visible even when the list is shortened.
  const selIndex = initiatives.findIndex((i) => i.id === sel);
  const shown = showAll || initiatives.length <= LIST_LIMIT ? initiatives : initiatives.slice(0, LIST_LIMIT);
  if (!showAll && selIndex >= LIST_LIMIT) shown.push(initiatives[selIndex]);
  const hidden = initiatives.length - shown.length;

  function pick(id: string) {
    setSelectedId(id);
    setTaskId(null);
  }

  async function addInitiative(title: string) {
    const id = await work.create("initiative", title);
    if (id) pick(id);
  }

  async function removeItem(item: WorkItem) {
    const n = kidsOf(item.id).length;
    const what = item.type === "initiative" ? "initiative" : item.type === "issue" ? "task" : "subtask";
    const msg = n > 0 ? `Delete this ${what} and the ${n} item(s) under it?` : `Delete this ${what}?`;
    if (!window.confirm(msg)) return;
    if (item.id === sel) setSelectedId(null);
    if (item.id === taskId) setTaskId(null);
    await work.remove(item.id);
  }

  const patch = (id: string, p: Partial<WorkItem>) => work.update(id, p);

  return (
    <div className={`ini ${task ? "has-drawer" : ""}`}>
      <aside className="ini-side" aria-label="Initiatives">
        <div className="ini-side-head">
          <h1>Initiatives</h1>
        </div>
        <QuickAdd placeholder="New initiative" label="New initiative title" onAdd={addInitiative} />

        <ul className="slim-list">
          {shown.map((i) => {
            const tasks = kidsOf(i.id).filter((t) => t.type === "issue");
            const done = tasks.filter((t) => t.status === "Done").length;
            return (
              <li key={i.id}>
                <button type="button" className={`slim-item ${sel === i.id ? "active" : ""}`} onClick={() => pick(i.id)}>
                  <span className="slim-title">{i.title}</span>
                  <span className="slim-count">
                    {done}/{tasks.length}
                  </span>
                </button>
              </li>
            );
          })}
          {loose.length > 0 && (
            <li>
              <button type="button" className={`slim-item slim-loose ${sel === LOOSE ? "active" : ""}`} onClick={() => pick(LOOSE)}>
                <span className="slim-title">Tasks without an initiative</span>
                <span className="slim-count">{loose.length}</span>
              </button>
            </li>
          )}
        </ul>
        {initiatives.length > LIST_LIMIT && (
          <button type="button" className="slim-more" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show ${hidden} more`}
          </button>
        )}
      </aside>

      <section className="ini-main">
        {work.error && <p className="error">{work.error}</p>}

        {work.loaded && initiatives.length === 0 && sel !== LOOSE && (
          <div className="empty-state">
            <h2>Start with an initiative</h2>
            <p>An initiative is a feature or outcome. Add one on the left, then break it into tasks.</p>
          </div>
        )}

        {selected && (
          <InitiativeView
            key={selected.id}
            item={selected}
            tasks={kidsOf(selected.id).filter((t) => t.type === "issue")}
            items={items}
            columns={work.columns}
            requests={reqs.rows.filter((r) => r.initiative_id === selected.id)}
            openTaskId={taskId}
            onOpenTask={(id) => setTaskId(taskId === id ? null : id)}
            onPatch={patch}
            onAddTask={(title) => work.create("issue", title, selected.id)}
            onRemove={removeItem}
            onRename={setRenaming}
          />
        )}

        {sel === LOOSE && (
          <article className="doc">
            <h2 className="doc-title">Tasks without an initiative</h2>
            <p className="subtle">Open a task to finish or delete it.</p>
            <TaskRows tasks={loose} items={items} columns={work.columns} openTaskId={taskId} onOpenTask={(id) => setTaskId(taskId === id ? null : id)} onPatch={patch} />
          </article>
        )}
      </section>

      {task && (
        <TaskDrawer
          key={task.id}
          task={task}
          initiative={task.parent_id ? byId.get(task.parent_id) : undefined}
          subtasks={kidsOf(task.id)}
          columns={work.columns}
          sprints={sprintsApi.sprints}
          onClose={() => setTaskId(null)}
          onPatch={patch}
          onAddSubtask={(title) => work.create("subtask", title, task.id)}
          onRemove={removeItem}
          onRename={setRenaming}
        />
      )}

      {renaming && <TitleDialog title={renaming.title} onSave={(t) => work.update(renaming.id, { title: t })} onClose={() => setRenaming(null)} />}
    </div>
  );
}

function InitiativeView({
  item,
  tasks,
  items,
  columns,
  requests,
  openTaskId,
  onOpenTask,
  onPatch,
  onAddTask,
  onRemove,
  onRename,
}: {
  item: WorkItem;
  tasks: WorkItem[];
  items: WorkItem[];
  columns: string[];
  requests: RequestRow[];
  openTaskId: string | null;
  onOpenTask: (id: string) => void;
  onPatch: (id: string, p: Partial<WorkItem>) => void;
  onAddTask: (title: string) => Promise<unknown>;
  onRemove: (item: WorkItem) => void;
  onRename: (item: WorkItem) => void;
}) {
  const done = tasks.filter((t) => t.status === "Done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const shared = tasks.filter((t) => t.is_public).length;

  return (
    <article className="doc">
      <div className="doc-bar">
        <select
          className={`chip-select ${item.quarter ? "has-value" : ""}`}
          value={item.quarter}
          onChange={(e) => onPatch(item.id, { quarter: e.target.value })}
          aria-label="Planned quarter"
        >
          <option value="">No quarter</option>
          {quarterOptions().map((q) => (
            <option key={q} value={q}>
              {quarterLabel(q)}
            </option>
          ))}
        </select>
        <StatusSelect value={item.status} options={columns} label="Status" onChange={(s) => onPatch(item.id, { status: s })} />
        {item.is_public && <span className="pill pill-client">Shared</span>}
        <span className="spacer" />
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onRename(item)}>
          Rename
        </button>
      </div>

      <h2 className="doc-title">{item.title}</h2>
      <SavedArea
        className="doc-text"
        value={item.description}
        placeholder="Describe it: the problem, who it is for, and what done looks like."
        label="Description"
        onSave={(v) => onPatch(item.id, { description: v })}
      />

      <section className="section">
        <div className="section-head">
          <h3>Tasks</h3>
          <span className="count">
            {done} of {tasks.length} done
          </span>
        </div>
        {tasks.length > 0 && (
          <span className="bar bar-thin">
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
        <TaskRows tasks={tasks} items={items} columns={columns} openTaskId={openTaskId} onOpenTask={onOpenTask} onPatch={onPatch} />
        <QuickAdd placeholder="Add a task" label="New task title" onAdd={onAddTask} />
      </section>

      <details className="fold">
        <summary>
          Client view
          <span className={`fold-note ${item.is_public ? "on" : ""}`}>
            {item.is_public ? `Shared · ${shared} task${shared === 1 ? "" : "s"} visible` : "Private"}
          </span>
        </summary>
        <div className="fold-body">
          <label className="switch-row">
            <input type="checkbox" checked={item.is_public} onChange={(e) => onPatch(item.id, { is_public: e.target.checked })} />
            <span>Clients with a linked request can follow this initiative: its quarter, progress, and the tasks you mark as visible.</span>
          </label>
          <SavedArea value={item.public_summary} placeholder="A short summary for clients" label="Summary for clients" onSave={(v) => onPatch(item.id, { public_summary: v })} />
          <h4 className="label">Linked requests</h4>
          {requests.length === 0 && <p className="subtle">None yet. Link requests from the Requests page.</p>}
          <ul className="list">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={`/requests?id=${r.id}`} className="row row-link">
                  <span className={`badge ${r.origin === "client" ? "badge-client" : "badge-internal"}`}>{r.origin === "client" ? "Client" : "Internal"}</span>
                  <span className="row-main">
                    <span className="row-title">{r.title}</span>
                  </span>
                  <span className={`pill status-${statusClass(r.status)}`}>{r.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <details className="fold">
        <summary>Discussion</summary>
        <div className="fold-body">
          <Comments itemId={item.id} />
        </div>
      </details>

      <div className="doc-foot">
        <button type="button" className="link-danger" onClick={() => onRemove(item)}>
          Delete initiative
        </button>
      </div>
    </article>
  );
}

// One quiet line per task. Clicking the name opens the drawer.
function TaskRows({
  tasks,
  items,
  columns,
  openTaskId,
  onOpenTask,
  onPatch,
}: {
  tasks: WorkItem[];
  items: WorkItem[];
  columns: string[];
  openTaskId: string | null;
  onOpenTask: (id: string) => void;
  onPatch: (id: string, p: Partial<WorkItem>) => void;
}) {
  return (
    <ul className="tasks">
      {tasks.map((t) => {
        const subs = items.filter((s) => s.parent_id === t.id);
        const subDone = subs.filter((s) => s.status === "Done").length;
        return (
          <li key={t.id} className={`task ${openTaskId === t.id ? "selected" : ""} ${t.status === "Done" ? "is-done" : ""}`}>
            <div className="task-row">
              <StatusToggle status={t.status} columns={columns} label={t.title} onChange={(s) => onPatch(t.id, { status: s })} />
              <button type="button" className="task-title" onClick={() => onOpenTask(t.id)} aria-expanded={openTaskId === t.id}>
                {t.title}
              </button>
              <span className="task-meta">
                {subs.length > 0 && (
                  <span className="mini-chip" title="Subtasks done">
                    {subDone}/{subs.length}
                  </span>
                )}
                {t.is_public && <span className="dot-client" title="Visible to clients" />}
                {t.assignee && (
                  <span className="avatar avatar-small" title={t.assignee}>
                    {t.assignee.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function TaskDrawer({
  task,
  initiative,
  subtasks,
  columns,
  sprints,
  onClose,
  onPatch,
  onAddSubtask,
  onRemove,
  onRename,
}: {
  task: WorkItem;
  initiative: WorkItem | undefined;
  subtasks: WorkItem[];
  columns: string[];
  sprints: Sprint[];
  onClose: () => void;
  onPatch: (id: string, p: Partial<WorkItem>) => void;
  onAddSubtask: (title: string) => Promise<unknown>;
  onRemove: (item: WorkItem) => void;
  onRename: (item: WorkItem) => void;
}) {
  const subDone = subtasks.filter((s) => s.status === "Done").length;

  return (
    <aside className="drawer" aria-label={`Task: ${task.title}`}>
      <div className="drawer-head">
        <span className="subtle drawer-crumb">{initiative ? initiative.title : "Task"}</span>
        <button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="drawer-title-row">
        <StatusToggle status={task.status} columns={columns} label={task.title} onChange={(s) => onPatch(task.id, { status: s })} />
        <h2 className="drawer-title">{task.title}</h2>
      </div>

      <dl className="props">
        <dt>Status</dt>
        <dd>
          <StatusSelect value={task.status} options={columns} label="Status" onChange={(s) => onPatch(task.id, { status: s })} />
        </dd>
        <dt>Sprint</dt>
        <dd>
          <SprintPicker value={task.sprint_id} sprints={sprints} label="Sprint" onChange={(id) => onPatch(task.id, { sprint_id: id })} />
        </dd>
        <dt>Assignee</dt>
        <dd>
          <SavedInput value={task.assignee} placeholder="Nobody" label="Assignee" onSave={(v) => onPatch(task.id, { assignee: v })} />
        </dd>
        <dt>Priority</dt>
        <dd>
          <PrioritySelect value={task.priority} label="Priority" onChange={(p) => onPatch(task.id, { priority: p })} />
        </dd>
        <dt>Clients</dt>
        <dd>
          <label className="switch-row compact">
            <input type="checkbox" checked={task.is_public} onChange={(e) => onPatch(task.id, { is_public: e.target.checked })} />
            <span>{task.is_public ? "Shown in the plan" : "Hidden"}</span>
          </label>
        </dd>
      </dl>

      <SavedArea
        className="drawer-text"
        value={task.description}
        placeholder="Add details, acceptance criteria, links…"
        label="Task details"
        onSave={(v) => onPatch(task.id, { description: v })}
      />

      <div className="section-head drawer-section">
        <h3>Subtasks</h3>
        {subtasks.length > 0 && (
          <span className="count">
            {subDone} of {subtasks.length}
          </span>
        )}
      </div>
      <ul className="subtasks">
        {subtasks.map((s) => (
          <li key={s.id} className={`subtask ${s.status === "Done" ? "is-done" : ""}`}>
            <StatusToggle status={s.status} columns={columns} label={s.title} onChange={(st) => onPatch(s.id, { status: st })} />
            <span className="subtask-title">{s.title}</span>
            <button type="button" className="icon-btn" aria-label={`Delete ${s.title}`} onClick={() => onRemove(s)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <QuickAdd placeholder="Add a subtask" label="New subtask title" onAdd={onAddSubtask} className="quick-add-small" />

      <details className="fold">
        <summary>Discussion</summary>
        <div className="fold-body">
          <Comments itemId={task.id} />
        </div>
      </details>

      <div className="drawer-foot">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onRename(task)}>
          Rename
        </button>
        <span className="spacer" />
        <button type="button" className="link-danger" onClick={() => onRemove(task)}>
          Delete task
        </button>
      </div>
    </aside>
  );
}
