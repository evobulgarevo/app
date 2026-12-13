"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Drawer from "@/components/Drawer";
import { Brief } from "@/components/Brief";
import { Sprint, WorkItem, byKey, laneName, taskPoints, upcomingSprints, useWork } from "@/lib/board";
import { Comments, Points, PointsPicker, PrioritySelect, QuickAdd, SavedInput, SprintButtons, StatusSelect, StatusToggle, TitleDialog } from "@/components/ui";

type Patch = (id: string, p: Partial<WorkItem>) => void;

// One quiet line per task. Clicking the name opens the task drawer.
export function TaskRows({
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
  onPatch: Patch;
}) {
  return (
    <ul className="tasks" data-drawer-keep>
      {tasks.map((t) => {
        const subs = items.filter((s) => s.parent_id === t.id);
        const subDone = subs.filter((s) => s.status === "Done").length;
        return (
          <li key={t.id} className={`task ${openTaskId === t.id ? "selected" : ""} ${t.status === "Done" ? "is-done" : ""}`}>
            <div className="task-row">
              <StatusToggle status={t.status} columns={columns} label={t.title} onChange={(s) => onPatch(t.id, { status: s })} />
              <button type="button" className="task-title" onClick={() => onOpenTask(t.id)} aria-expanded={openTaskId === t.id}>
                <span className="key">{t.key}</span>
                {t.title}
              </button>
              <span className="task-meta">
                {subs.length > 0 && (
                  <span className="mini-chip" title="Subtasks done">
                    {subDone}/{subs.length}
                  </span>
                )}
                {t.is_public && (
                  <span className="seen-by-clients" title="Clients can see this task" aria-label="Clients can see this task">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </span>
                )}
                <Points value={taskPoints(t, items)} />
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

// Everything about one task: properties, details, subtasks, discussion.
// A subtask opens in the same drawer as its own simple view, with a way back.
export function TaskPanel({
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
  focusSub,
}: {
  focusSub?: string | null;
  task: WorkItem;
  initiative: WorkItem | undefined;
  subtasks: WorkItem[];
  columns: string[];
  sprints: Sprint[];
  onClose: () => void;
  onPatch: Patch;
  onAddSubtask: (title: string) => Promise<unknown>;
  onRemove: (item: WorkItem) => void;
  onRename: (item: WorkItem) => void;
}) {
  const subDone = subtasks.filter((s) => s.status === "Done").length;
  const subPoints = subtasks.reduce((n, s) => n + (s.points ?? 0), 0);
  const [subId, setSubId] = useState<string | null>(focusSub ?? null);
  useEffect(() => {
    setSubId(focusSub ?? null);
  }, [focusSub, task.id]);
  const sub = subId ? subtasks.find((s) => s.id === subId) : undefined;

  const where = (id: string | null) => {
    if (!id) return "Backlog";
    const up = upcomingSprints(sprints, 3);
    const i = up.findIndex((x) => x.id === id);
    if (i === 2) return "Following";
    if (i >= 0) return laneName(up[i], i, up[0]);
    return sprints.find((x) => x.id === id)?.name ?? "";
  };

  const close = (
    <button type="button" className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={onClose}>
      ×
    </button>
  );

  // ---------- one subtask ----------
  if (sub) {
    return (
      <div className="panel-view" key={sub.id}>
        <div className="drawer-title-row">
          <StatusToggle status={sub.status} columns={columns} label={sub.title} onChange={(s) => onPatch(sub.id, { status: s })} />
          <h2 className="drawer-title">{sub.title}</h2>
          {close}
        </div>
        <div className="drawer-meta">
          <span className="eyebrow">Subtask · {sub.key}</span>
          <span className="meta-sep">in</span>
          <button type="button" className="back-link" onClick={() => setSubId(null)} title="Back to the task">
            <span aria-hidden="true">←</span>
            <span className="key">{task.key}</span>
            <span className="crumb-title">{task.title}</span>
          </button>
        </div>

        <div className="fields">
          <div className="field-cell">
            <span className="field-label">Status</span>
            <StatusSelect value={sub.status} options={columns} label="Status" onChange={(s) => onPatch(sub.id, { status: s })} />
          </div>
          <div className="field-cell">
            <span className="field-label">Assignee</span>
            <SavedInput value={sub.assignee} placeholder="Nobody" label="Assignee" onSave={(v) => onPatch(sub.id, { assignee: v })} />
          </div>
          <div className="field-cell field-wide">
            <span className="field-label">Sprint</span>
            <SprintButtons label="Sprint" value={sub.sprint_id} sprints={sprints} onChange={(id) => onPatch(sub.id, { sprint_id: id })} />
          </div>
          <div className="field-cell field-wide">
            <span className="field-label">Story points</span>
            <PointsPicker value={sub.points} onChange={(v) => onPatch(sub.id, { points: v })} />
          </div>
        </div>

        <h3 className="drawer-h">Description</h3>
        <Brief kind="subtask" value={sub.description} onSave={(v) => onPatch(sub.id, { description: v })} />

        <div className="drawer-foot">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onRename(sub)}>
            Rename
          </button>
          <span className="spacer" />
          <button
            type="button"
            className="link-danger"
            onClick={() => {
              setSubId(null);
              onRemove(sub);
            }}
          >
            Delete subtask
          </button>
        </div>
      </div>
    );
  }

  // ---------- the task ----------
  return (
    <div className="panel-view" key={task.id}>
      <div className="drawer-title-row">
        <StatusToggle status={task.status} columns={columns} label={task.title} onChange={(s) => onPatch(task.id, { status: s })} />
        <h2 className="drawer-title">{task.title}</h2>
        {close}
      </div>
      <nav className="drawer-meta" aria-label="Where this task belongs">
        <span className="eyebrow">Task · {task.key}</span>
        <span className="meta-sep">in</span>
        {initiative ? (
          <Link href={`/product-one/work?item=${initiative.id}`} className="crumb-link" title={`Open ${initiative.title}`} onClick={onClose}>
            <span className="key">{initiative.key}</span>
            <span className="crumb-title">{initiative.title}</span>
          </Link>
        ) : (
          <span className="crumb-title">no initiative</span>
        )}
      </nav>

      <div className="fields">
        <div className="field-cell">
          <span className="field-label">Status</span>
          <StatusSelect value={task.status} options={columns} label="Status" onChange={(s) => onPatch(task.id, { status: s })} />
        </div>
        <div className="field-cell">
          <span className="field-label">Priority</span>
          <PrioritySelect value={task.priority} label="Priority" onChange={(p) => onPatch(task.id, { priority: p })} />
        </div>
        <div className="field-cell">
          <span className="field-label">Assignee</span>
          <SavedInput value={task.assignee} placeholder="Nobody" label="Assignee" onSave={(v) => onPatch(task.id, { assignee: v })} />
        </div>
        <div className="field-cell">
          <span className="field-label">Story points</span>
          {subPoints ? (
            <span className="pts-rollup" title="A task with estimated subtasks is the sum of its subtasks">
              <strong>{subPoints}</strong> from subtasks
            </span>
          ) : (
            <PointsPicker value={task.points} onChange={(v) => onPatch(task.id, { points: v })} />
          )}
        </div>
        <div className="field-cell field-wide">
          <span className="field-label">Sprint</span>
          <SprintButtons label="Sprint" value={task.sprint_id} sprints={sprints} onChange={(id) => onPatch(task.id, { sprint_id: id })} />
        </div>
        <label className="field-cell field-wide field-switch">
          <input type="checkbox" checked={task.is_public} onChange={(e) => onPatch(task.id, { is_public: e.target.checked })} />
          <span>Show this task to clients in their plan</span>
        </label>
      </div>

      <h3 className="drawer-h">Description</h3>
      <Brief kind="task" value={task.description} onSave={(v) => onPatch(task.id, { description: v })} />

      <div className="section-head drawer-section">
        <h3 className="drawer-h">Subtasks</h3>
        {subtasks.length > 0 && (
          <span className="count">
            {subDone} of {subtasks.length} done{subPoints ? ` · ${subPoints} points` : ""}
          </span>
        )}
      </div>
      <ul className="subtasks">
        {subtasks.map((s) => (
          <li key={s.id} className={`subtask ${s.status === "Done" ? "is-done" : ""}`}>
            <div className="subtask-row">
              <StatusToggle status={s.status} columns={columns} label={s.title} onChange={(st) => onPatch(s.id, { status: st })} />
              <button type="button" className="subtask-title subtask-open" onClick={() => setSubId(s.id)} title="Open subtask">
                {s.title}
              </button>
              {s.status !== "Done" && <span className="subtask-when">{where(s.sprint_id)}</span>}
              <Points value={s.points} />
              <span className="subtask-go" aria-hidden="true">
                ›
              </span>
            </div>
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
    </div>
  );
}

// The task drawer with everything it needs, for pages that only show cards.
// Opening a subtask opens its task.
export function TaskDrawer({
  work,
  sprints,
  itemId,
  onClose,
}: {
  work: ReturnType<typeof useWork>;
  sprints: Sprint[];
  itemId: string | null;
  onClose: () => void;
}) {
  const [renaming, setRenaming] = useState<WorkItem | null>(null);
  const byId = new Map(work.items.map((i) => [i.id, i]));
  const picked = itemId ? byId.get(itemId) : undefined;
  const task = picked?.type === "subtask" && picked.parent_id ? byId.get(picked.parent_id) : picked?.type === "issue" ? picked : undefined;

  async function remove(item: WorkItem) {
    const n = work.items.filter((i) => i.parent_id === item.id).length;
    const what = item.type === "issue" ? "task" : "subtask";
    if (!window.confirm(n > 0 ? `Delete this ${what} and the ${n} item(s) under it?` : `Delete this ${what}?`)) return;
    if (item.id === task?.id) onClose();
    await work.remove(item.id);
  }

  return (
    <>
      <Drawer open={!!task} onClose={onClose} label="Task" contentKey={task?.id}>
        {task && (
          <TaskPanel
            task={task}
            initiative={task.parent_id ? byId.get(task.parent_id) : undefined}
            subtasks={work.items.filter((i) => i.parent_id === task.id).sort(byKey)}
            columns={work.columns}
            sprints={sprints}
            onClose={onClose}
            onPatch={(id, p) => work.update(id, p)}
            onAddSubtask={(title) => work.create("subtask", title, task.id)}
            onRemove={remove}
            onRename={setRenaming}
            focusSub={picked?.type === "subtask" ? picked.id : null}
          />
        )}
      </Drawer>
      {renaming && <TitleDialog title={renaming.title} onSave={(t) => work.update(renaming.id, { title: t })} onClose={() => setRenaming(null)} />}
    </>
  );
}
