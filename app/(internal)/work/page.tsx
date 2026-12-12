"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  RequestRow,
  WorkItem,
  byKey,
  quarterLabel,
  quarterOptions,
  statusClass,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";
import { Comments, PointsPicker, QuickAdd, SavedArea, StatusSelect, TitleDialog } from "@/components/ui";
import Drawer from "@/components/Drawer";
import { Brief, BriefView } from "@/components/Brief";
import { useRouter } from "next/navigation";
import { TEMPLATES, useDocs, useDocsFor } from "@/lib/docs";
import { TaskPanel, TaskRows } from "@/components/TaskPanel";

const LOOSE = "__loose";
const LIST_LIMIT = 8;

// Initiatives: a slim list on the left, the chosen initiative in the middle,
// and a drawer on the right for the task you open.
export default function InitiativesPage() {
  const params = useSearchParams();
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
  // Soonest quarter first; unscheduled and finished ones last.
  const rankQ = (i: WorkItem) => (i.status === "Done" ? "9" : i.quarter || "8");
  const initiatives = items.filter((i) => i.type === "initiative").sort((a, b) => rankQ(a).localeCompare(rankQ(b)) || byKey(a, b));
  const loose = items.filter((i) => i.type === "issue" && !i.parent_id).sort(byKey);

  // Open an item from a link such as /work?item=<id>.
  useEffect(() => {
    setLinkId(params.get("item"));
  }, [params]);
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
    <div className="ini">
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
                  <span className="key">{i.key}</span>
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

      <Drawer open={!!task} onClose={() => setTaskId(null)} label="Task" contentKey={task?.id}>
        {task && (
          <TaskPanel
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
      </Drawer>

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
        <span className="bar-points">
          <span className="bar-label">Points</span>
          <PointsPicker compact value={item.points} onChange={(v) => onPatch(item.id, { points: v })} />
        </span>
        <span className="spacer" />
        <button type="button" className="btn btn-ghost btn-small" onClick={() => onRename(item)}>
          Rename
        </button>
      </div>

      <h2 className="doc-title">
        <span className="key key-title">{item.key}</span>
        {item.title}
      </h2>
      <PrdSection key={item.id} value={item.description} onSave={(v) => onPatch(item.id, { description: v })} />

      <InitiativeDocs initiative={item} />

      <section className="section">
        <div className="section-head">
          <h3>Tasks</h3>
          <span className="count">
            {done} of {tasks.length} done
            {tasks.some((t) => t.points) ? ` · ${tasks.reduce((n, t) => n + (t.points ?? 0), 0)} points` : ""}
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

// The initiative's PRD: a short preview that opens to the full document.
function PrdSection({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const sections = (value.match(/^## /gm) ?? []).length;
  return (
    <section className="section prd">
      <div className="section-head">
        <h3>PRD</h3>
        {sections > 0 && <span className="count">{sections} sections</span>}
        {value.trim() && (
          <button type="button" className="btn btn-ghost btn-small prd-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Collapse" : "Read the full PRD"}
          </button>
        )}
      </div>
      {open || !value.trim() ? (
        <Brief kind="initiative" className="doc-brief" value={value} onSave={onSave} />
      ) : (
        <button type="button" className="prd-preview" onClick={() => setOpen(true)} aria-label="Open the full PRD">
          <BriefView text={value} className="doc-brief" />
        </button>
      )}
    </section>
  );
}

// Other docs linked to an initiative.
function InitiativeDocs({ initiative }: { initiative: WorkItem }) {
  const linked = useDocsFor(initiative.id);
  const docsApi = useDocs();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function newPrd() {
    const prd = TEMPLATES.find((t) => t.key === "prd");
    if (!prd || busy) return;
    setBusy(true);
    const id = await docsApi.create({ title: `PRD: ${initiative.title}`, content: prd.blocks(), initiative_id: initiative.id });
    setBusy(false);
    if (id) router.push(`/docs?page=${id}`);
  }

  return (
    <div className="ini-docs">
      <span className="label">Related docs</span>
      {linked.map((d) => (
        <Link key={d.id} href={`/docs?page=${d.id}`} className="doc-chip">
          {d.title || "Untitled"}
        </Link>
      ))}
      <button type="button" className="doc-chip doc-chip-add" onClick={newPrd} disabled={busy}>
        + New doc
      </button>
    </div>
  );
}
