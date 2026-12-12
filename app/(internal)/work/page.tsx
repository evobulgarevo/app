"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CHILD_TYPE,
  ItemType,
  RequestRow,
  Sprint,
  TYPE_LABEL,
  WorkItem,
  byKey,
  quarterLabel,
  quarterOptions,
  statusClass,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";
import { Comments, PrioritySelect, SavedArea, SavedInput, SprintPicker, StatusSelect, TitleDialog } from "@/components/ui";

export default function WorkPage() {
  const work = useWork();
  const sprints = useSprints();
  const reqs = useRequests();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<"all" | "initiative" | "issue">("all");
  const [query, setQuery] = useState("");
  const [newType, setNewType] = useState<ItemType>("initiative");
  const [newTitle, setNewTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);

  // Open an item directly from a link, e.g. /work?item=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("item");
    if (id) setSelectedId(id);
  }, []);

  const items = work.items;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const childrenOf = useMemo(() => {
    const m = new Map<string, WorkItem[]>();
    for (const i of items) {
      if (!i.parent_id) continue;
      const list = m.get(i.parent_id) ?? [];
      list.push(i);
      m.set(i.parent_id, list);
    }
    for (const list of m.values()) list.sort(byKey);
    return m;
  }, [items]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;

  const q = query.trim().toLowerCase();
  const matches = (i: WorkItem) => !q || [i.key, i.title, i.assignee].some((v) => v.toLowerCase().includes(q));
  const subtreeMatches = (i: WorkItem): boolean => matches(i) || (childrenOf.get(i.id) ?? []).some(subtreeMatches);

  const roots = items
    .filter((i) => i.type === "initiative" || (i.type === "issue" && !i.parent_id))
    .filter((i) => filter === "all" || i.type === filter)
    .filter(subtreeMatches)
    .sort(byKey);

  const isOpen = (id: string) => open[id] ?? true;
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !isOpen(id) }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const id = await work.create(newType, title);
    setNewTitle("");
    if (id) setSelectedId(id);
  }

  function renderRow(i: WorkItem, depth: number): React.ReactNode {
    const kids = (childrenOf.get(i.id) ?? []).filter(subtreeMatches);
    const expanded = isOpen(i.id);
    return (
      <li key={i.id}>
        <div
          className={`tree-row ${i.id === selectedId ? "active" : ""} ${i.status === "Done" ? "done" : ""}`}
          style={{ paddingLeft: 8 + depth * 16 }}
        >
          <button
            type="button"
            className="twisty"
            aria-label={expanded ? "Collapse" : "Expand"}
            onClick={() => kids.length > 0 && toggle(i.id)}
            disabled={kids.length === 0}
          >
            {kids.length > 0 ? (expanded ? "▾" : "▸") : ""}
          </button>
          <button type="button" className="tree-main" onClick={() => setSelectedId(i.id)}>
            <span className={`type-tag type-${i.type}`}>{TYPE_LABEL[i.type]}</span>
            <span className="key">{i.key}</span>
            <span className="tree-title">{i.title}</span>
            <span className={`dot dot-${statusClass(i.status)}`} title={i.status} />
          </button>
        </div>
        {kids.length > 0 && expanded && <ul className="tree">{kids.map((k) => renderRow(k, depth + 1))}</ul>}
      </li>
    );
  }

  return (
    <>
      <h1 className="page-title">Work</h1>

      <div className="workspace">
        <aside className="list">
          <div className="list-tools">
            <input
              type="search"
              className="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search work"
            />
            <div className="segmented" role="tablist">
              {(["all", "initiative", "issue"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={filter === f ? "seg active" : "seg"}
                  onClick={() => setFilter(f)}
                >
                  {f === "all" ? "All" : f === "initiative" ? "Initiatives" : "Issues"}
                </button>
              ))}
            </div>
          </div>

          <ul className="tree">
            {work.loaded && items.length === 0 && <li className="muted-line">Nothing yet. Add an initiative below.</li>}
            {roots.map((r) => renderRow(r, 0))}
          </ul>

          <form onSubmit={create} className="new-item">
            <select value={newType} onChange={(e) => setNewType(e.target.value as ItemType)} aria-label="Type">
              <option value="initiative">Initiative</option>
              <option value="issue">Issue</option>
            </select>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title"
              aria-label="New item title"
            />
            <button type="submit">Add</button>
          </form>
        </aside>

        <section className="detail">
          {work.error && <p className="error">{work.error}</p>}
          {!selected && <p className="muted-line">Select an initiative, issue, or subtask to see its details.</p>}

          {selected && (
            <ItemView
              key={selected.id}
              item={selected}
              parent={selected.parent_id ? byId.get(selected.parent_id) ?? null : null}
              columns={work.columns}
              sprints={sprints.sprints}
              children={childrenOf.get(selected.id) ?? []}
              requests={reqs.rows.filter((r) => r.initiative_id === selected.id)}
              onSelect={setSelectedId}
              onPatch={(p) => work.update(selected.id, p)}
              onEditTitle={() => setEditingTitle(true)}
              onAddChild={async (title) => {
                const childType = CHILD_TYPE[selected.type];
                if (!childType) return;
                const id = await work.create(childType, title, selected.id, selected.quarter);
                if (id) setSelectedId(id);
              }}
              onDelete={async () => {
                const n = (childrenOf.get(selected.id) ?? []).length;
                const msg = n > 0 ? `Delete ${selected.key} and its ${n} item(s)?` : `Delete ${selected.key}?`;
                if (!window.confirm(msg)) return;
                setSelectedId(selected.parent_id);
                await work.remove(selected.id);
              }}
            />
          )}
        </section>
      </div>

      {editingTitle && selected && (
        <TitleDialog
          title={selected.title}
          onSave={(t) => work.update(selected.id, { title: t })}
          onClose={() => setEditingTitle(false)}
        />
      )}
    </>
  );
}

function ItemView({
  item,
  parent,
  columns,
  sprints,
  children,
  requests,
  onSelect,
  onPatch,
  onEditTitle,
  onAddChild,
  onDelete,
}: {
  item: WorkItem;
  parent: WorkItem | null;
  columns: string[];
  sprints: Sprint[];
  children: WorkItem[];
  requests: RequestRow[];
  onSelect: (id: string) => void;
  onPatch: (p: Partial<WorkItem>) => void;
  onEditTitle: () => void;
  onAddChild: (title: string) => void;
  onDelete: () => void;
}) {
  const [childTitle, setChildTitle] = useState("");
  const quarters = quarterOptions();
  const childLabel = item.type === "initiative" ? "Issues" : item.type === "issue" ? "Subtasks" : null;
  const done = children.filter((c) => c.status === "Done").length;

  return (
    <>
      {parent && (
        <nav className="crumb">
          <button type="button" className="link" onClick={() => onSelect(parent.id)}>
            ← {parent.key} {parent.title}
          </button>
        </nav>
      )}

      <div className="title-row">
        <span className={`type-tag type-${item.type}`}>{TYPE_LABEL[item.type]}</span>
        <span className="key">{item.key}</span>
        <h2 className="title">{item.title}</h2>
        <button type="button" className="edit-btn" aria-label="Edit title" title="Edit title" onClick={onEditTitle}>
          ✎
        </button>
        <StatusSelect value={item.status} options={columns} label="Status" onChange={(s) => onPatch({ status: s })} />
      </div>

      <div className="meta">
        <PrioritySelect value={item.priority} label="Priority" onChange={(p) => onPatch({ priority: p })} />
        <label className="field">
          <span className="field-label">Assignee</span>
          <SavedInput value={item.assignee} placeholder="Unassigned" label="Assignee" onSave={(v) => onPatch({ assignee: v })} />
        </label>
        <label className="field">
          <span className="field-label">Sprint</span>
          <SprintPicker
            value={item.sprint_id}
            sprints={sprints}
            label="Sprint"
            onChange={(id) => onPatch({ sprint_id: id })}
          />
        </label>
        {item.type === "initiative" && (
          <label className="field">
            <span className="field-label">Planned for</span>
            <select value={item.quarter} onChange={(e) => onPatch({ quarter: e.target.value })}>
              <option value="">Unscheduled</option>
              {quarters.map((q) => (
                <option key={q} value={q}>
                  {quarterLabel(q)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="block">
        <h3 className="block-title">Description · internal</h3>
        <SavedArea
          value={item.description}
          placeholder="What is this, and why does it matter?"
          label="Description"
          onSave={(v) => onPatch({ description: v })}
        />
      </div>

      <div className="block">
        <h3 className="block-title">Visibility to requesters</h3>
        <label className="check">
          <input type="checkbox" checked={item.is_public} onChange={(e) => onPatch({ is_public: e.target.checked })} />
          {item.type === "initiative"
            ? "Requesters linked to this initiative can see its quarter, progress, and public issues"
            : "Requesters linked to the initiative can see this issue as a task"}
        </label>
        {item.type === "initiative" && (
          <SavedArea
            value={item.public_summary}
            placeholder="A short summary requesters will read"
            label="Public summary"
            onSave={(v) => onPatch({ public_summary: v })}
          />
        )}
      </div>

      {item.type === "initiative" && (
        <div className="block">
          <h3 className="block-title">
            Requests <span className="count">{requests.length}</span>
          </h3>
          {requests.length === 0 && <p className="muted-line">No requests are linked to this initiative yet.</p>}
          {requests.length > 0 && (
            <ul className="list-plain">
              {requests.map((r) => (
                <li key={r.id}>
                  <a href={`/requests?id=${r.id}`} className="child-row">
                    <span className="key">{r.key}</span>
                    <span className="row-title">{r.title}</span>
                    <span className="row-meta">{r.origin === "client" ? "External" : "Internal"}</span>
                    <span className={`pill pill-${statusClass(r.status)}`}>{r.status}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {childLabel && (
        <div className="block">
          <div className="block-head">
            <h3 className="block-title">
              {childLabel} <span className="count">{done}/{children.length} done</span>
            </h3>
          </div>
          {children.length > 0 && (
            <ul className="list-plain">
              {children.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={c.status === "Done" ? "child-row done" : "child-row"}
                    onClick={() => onSelect(c.id)}
                  >
                    <span className="key">{c.key}</span>
                    <span className="row-title">{c.title}</span>
                    <span className="row-meta">{c.assignee || "—"}</span>
                    <span className={`pill pill-${statusClass(c.status)}`}>{c.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="add-row"
            onSubmit={(e) => {
              e.preventDefault();
              const t = childTitle.trim();
              if (!t) return;
              onAddChild(t);
              setChildTitle("");
            }}
          >
            <input
              value={childTitle}
              onChange={(e) => setChildTitle(e.target.value)}
              placeholder={`Add ${item.type === "initiative" ? "an issue" : "a subtask"}`}
              aria-label={`New ${item.type === "initiative" ? "issue" : "subtask"} title`}
            />
            <button type="submit">Add</button>
          </form>
        </div>
      )}

      <details className="fold">
        <summary>Discussion</summary>
        <div className="fold-body">
          <Comments itemId={item.id} />
        </div>
      </details>

      <div className="footer-actions">
        <button type="button" className="danger-link" onClick={onDelete}>
          Delete {TYPE_LABEL[item.type].toLowerCase()}
        </button>
      </div>
    </>
  );
}
