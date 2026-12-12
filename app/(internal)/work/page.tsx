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

// Initiatives: the list on the left, the chosen initiative on the right.
// An initiative is a description plus a checklist of tasks; each task can
// open to show its details and subtasks.
export default function InitiativesPage() {
  const work = useWork();
  const sprintsApi = useSprints();
  const reqs = useRequests();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [query, setQuery] = useState("");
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
    setOpenTask(task.id);
  }, [linkId, work.loaded, byId]);

  const sel = selectedId ?? initiatives[0]?.id ?? null;
  const selected = sel && sel !== LOOSE ? byId.get(sel) ?? null : null;

  const q = query.trim().toLowerCase();
  const shown = initiatives.filter((i) => !q || i.title.toLowerCase().includes(q) || i.key.toLowerCase().includes(q));

  async function addInitiative(title: string) {
    const id = await work.create("initiative", title);
    if (id) {
      setSelectedId(id);
      setOpenTask(null);
    }
  }

  async function removeItem(item: WorkItem) {
    const n = kidsOf(item.id).length;
    const what = item.type === "initiative" ? "initiative" : item.type === "issue" ? "task" : "subtask";
    const msg = n > 0 ? `Delete this ${what} and the ${n} item(s) under it?` : `Delete this ${what}?`;
    if (!window.confirm(msg)) return;
    if (item.id === sel) setSelectedId(null);
    await work.remove(item.id);
  }

  return (
    <div className="split">
      <aside className="split-list" aria-label="Initiatives">
        <div className="split-list-head">
          <h1>Initiatives</h1>
          <span className="count">{initiatives.length}</span>
        </div>

        <QuickAdd placeholder="New initiative" label="New initiative title" onAdd={addInitiative} className="quick-add-boxed" />

        {initiatives.length > 7 && (
          <input
            type="search"
            className="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search initiatives"
            aria-label="Search initiatives"
          />
        )}

        <ul className="ini-list">
          {shown.map((i) => {
            const tasks = kidsOf(i.id).filter((t) => t.type === "issue");
            const done = tasks.filter((t) => t.status === "Done").length;
            const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
            return (
              <li key={i.id}>
                <button
                  type="button"
                  className={`ini-item ${sel === i.id ? "active" : ""}`}
                  onClick={() => {
                    setSelectedId(i.id);
                    setOpenTask(null);
                  }}
                >
                  <span className="ini-title">{i.title}</span>
                  <span className="ini-meta">
                    <span>{i.quarter ? quarterLabel(i.quarter) : "Unscheduled"}</span>
                    <span>
                      {done}/{tasks.length} tasks
                    </span>
                  </span>
                  <span className="bar bar-thin">
                    <span style={{ width: `${pct}%` }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {loose.length > 0 && (
          <button
            type="button"
            className={`ini-item ini-loose ${sel === LOOSE ? "active" : ""}`}
            onClick={() => {
              setSelectedId(LOOSE);
              setOpenTask(null);
            }}
          >
            <span className="ini-title">Tasks without an initiative</span>
            <span className="ini-meta">
              <span>{loose.length} tasks</span>
            </span>
          </button>
        )}
      </aside>

      <section className="split-detail">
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
            allItems={items}
            columns={work.columns}
            sprints={sprintsApi.sprints}
            requests={reqs.rows.filter((r) => r.initiative_id === selected.id)}
            openTask={openTask}
            setOpenTask={setOpenTask}
            onPatch={(id, p) => work.update(id, p)}
            onCreate={(type, title, parentId) => work.create(type, title, parentId)}
            onRemove={removeItem}
            onRename={setRenaming}
          />
        )}

        {sel === LOOSE && (
          <div className="doc">
            <h2 className="doc-title">Tasks without an initiative</h2>
            <p className="subtle">Open a task to move it into place, or delete it.</p>
            <TaskList
              tasks={loose}
              allItems={items}
              columns={work.columns}
              sprints={sprintsApi.sprints}
              openTask={openTask}
              setOpenTask={setOpenTask}
              onPatch={(id, p) => work.update(id, p)}
              onCreate={(type, title, parentId) => work.create(type, title, parentId)}
              onRemove={removeItem}
              onRename={setRenaming}
              parentId={null}
            />
          </div>
        )}
      </section>

      {renaming && (
        <TitleDialog
          title={renaming.title}
          onSave={(t) => work.update(renaming.id, { title: t })}
          onClose={() => setRenaming(null)}
        />
      )}
    </div>
  );
}

type Handlers = {
  columns: string[];
  sprints: Sprint[];
  allItems: WorkItem[];
  openTask: string | null;
  setOpenTask: (id: string | null) => void;
  onPatch: (id: string, p: Partial<WorkItem>) => void;
  onCreate: (type: "issue" | "subtask", title: string, parentId: string | null) => Promise<string | null>;
  onRemove: (item: WorkItem) => void;
  onRename: (item: WorkItem) => void;
};

function InitiativeView({
  item,
  tasks,
  requests,
  ...h
}: { item: WorkItem; tasks: WorkItem[]; requests: RequestRow[] } & Handlers) {
  const done = tasks.filter((t) => t.status === "Done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const shared = tasks.filter((t) => t.is_public).length;

  return (
    <article className="doc">
      <div className="doc-bar">
        <span className="key">{item.key}</span>
        <StatusSelect value={item.status} options={h.columns} label="Status" onChange={(s) => h.onPatch(item.id, { status: s })} />
        <select
          className={`chip-select ${item.quarter ? "has-value" : ""}`}
          value={item.quarter}
          onChange={(e) => h.onPatch(item.id, { quarter: e.target.value })}
          aria-label="Planned quarter"
        >
          <option value="">No quarter</option>
          {quarterOptions().map((q) => (
            <option key={q} value={q}>
              {quarterLabel(q)}
            </option>
          ))}
        </select>
        <span className="spacer" />
        <button type="button" className="btn btn-ghost btn-small" onClick={() => h.onRename(item)}>
          Rename
        </button>
      </div>

      <h2 className="doc-title">{item.title}</h2>

      <SavedArea
        className="doc-text"
        value={item.description}
        placeholder="Describe it: the problem, who it is for, and what done looks like."
        label="Description"
        onSave={(v) => h.onPatch(item.id, { description: v })}
      />

      <section className="section">
        <div className="section-head">
          <h3>Tasks</h3>
          <span className="count">
            {done} of {tasks.length} done
          </span>
        </div>
        {tasks.length > 0 && (
          <span className="bar">
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
        <TaskList tasks={tasks} parentId={item.id} {...h} />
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
            <input type="checkbox" checked={item.is_public} onChange={(e) => h.onPatch(item.id, { is_public: e.target.checked })} />
            <span>
              Clients with a linked request can follow this initiative: its quarter, progress, and the tasks you mark as
              visible.
            </span>
          </label>
          <SavedArea
            value={item.public_summary}
            placeholder="A short summary for clients"
            label="Summary for clients"
            onSave={(v) => h.onPatch(item.id, { public_summary: v })}
          />
          <h4 className="label">Linked requests</h4>
          {requests.length === 0 && <p className="subtle">None yet. Link requests from the Requests page.</p>}
          <ul className="list">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={`/requests?id=${r.id}`} className="row row-link">
                  <span className={`badge ${r.origin === "client" ? "badge-client" : "badge-internal"}`}>
                    {r.origin === "client" ? "Client" : "Internal"}
                  </span>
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
        <button type="button" className="link-danger" onClick={() => h.onRemove(item)}>
          Delete initiative
        </button>
      </div>
    </article>
  );
}

function TaskList({ tasks, parentId, ...h }: { tasks: WorkItem[]; parentId: string | null } & Handlers) {
  return (
    <>
      <ul className="tasks">
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} subtasks={h.allItems.filter((s) => s.parent_id === t.id).sort(byKey)} {...h} />
        ))}
      </ul>
      {parentId && (
        <QuickAdd
          placeholder="Add a task"
          label="New task title"
          onAdd={async (title) => {
            const id = await h.onCreate("issue", title, parentId);
            if (id) h.setOpenTask(null);
          }}
        />
      )}
    </>
  );
}

function TaskRow({ task, subtasks, ...h }: { task: WorkItem; subtasks: WorkItem[] } & Handlers) {
  const open = h.openTask === task.id;
  const subDone = subtasks.filter((s) => s.status === "Done").length;
  const toggle = () => h.setOpenTask(open ? null : task.id);

  return (
    <li className={`task ${open ? "open" : ""} ${task.status === "Done" ? "is-done" : ""}`}>
      <div className="task-row">
        <StatusToggle status={task.status} columns={h.columns} label={task.title} onChange={(s) => h.onPatch(task.id, { status: s })} />
        <button type="button" className="task-title" onClick={toggle} aria-expanded={open}>
          {task.title}
        </button>
        <span className="task-meta">
          {subtasks.length > 0 && (
            <span>
              {subDone}/{subtasks.length}
            </span>
          )}
          {task.is_public && (
            <span className="text-client" title="Visible to clients">
              Shared
            </span>
          )}
          {task.assignee && <span>{task.assignee}</span>}
        </span>
        <SprintPicker value={task.sprint_id} sprints={h.sprints} label={`Sprint for ${task.title}`} onChange={(id) => h.onPatch(task.id, { sprint_id: id })} />
      </div>

      {open && (
        <div className="task-body">
          <SavedArea
            value={task.description}
            placeholder="Details, acceptance criteria, links…"
            label="Task details"
            onSave={(v) => h.onPatch(task.id, { description: v })}
          />

          <ul className="subtasks">
            {subtasks.map((s) => (
              <li key={s.id} className={`subtask ${s.status === "Done" ? "is-done" : ""}`}>
                <StatusToggle status={s.status} columns={h.columns} label={s.title} onChange={(st) => h.onPatch(s.id, { status: st })} />
                <span className="subtask-title">{s.title}</span>
                <button type="button" className="icon-btn" aria-label={`Delete ${s.title}`} onClick={() => h.onRemove(s)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
          <QuickAdd placeholder="Add a subtask" label="New subtask title" onAdd={(title) => h.onCreate("subtask", title, task.id)} className="quick-add-small" />

          <div className="task-fields">
            <label className="mini-field">
              <span className="label">Assignee</span>
              <SavedInput value={task.assignee} placeholder="Nobody" label="Assignee" onSave={(v) => h.onPatch(task.id, { assignee: v })} />
            </label>
            <label className="mini-field">
              <span className="label">Priority</span>
              <PrioritySelect value={task.priority} label="Priority" onChange={(p) => h.onPatch(task.id, { priority: p })} />
            </label>
            <label className="switch-row compact">
              <input type="checkbox" checked={task.is_public} onChange={(e) => h.onPatch(task.id, { is_public: e.target.checked })} />
              <span>Visible to clients</span>
            </label>
          </div>

          <div className="task-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => h.onRename(task)}>
              Rename
            </button>
            <button type="button" className="link-danger" onClick={() => h.onRemove(task)}>
              Delete task
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
