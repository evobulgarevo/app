"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DOC_LABEL,
  ItemType,
  TYPE_LABEL,
  WorkItem,
  byKey,
  quarterLabel,
  quarterOptions,
  statusClass,
  useDocs,
  useWork,
} from "@/lib/board";
import { Comments, PrioritySelect, SavedArea, SavedInput, StatusSelect, TitleDialog } from "@/components/ui";

const CHILD_TYPE: Record<ItemType, ItemType | null> = {
  epic: "issue",
  issue: "subtask",
  subtask: null,
};

export default function WorkPage() {
  const work = useWork();
  const docs = useDocs();
  const router = useRouter();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<"all" | "epic" | "issue">("all");
  const [query, setQuery] = useState("");
  const [newType, setNewType] = useState<ItemType>("epic");
  const [newTitle, setNewTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);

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
  const matches = (i: WorkItem) =>
    !q || [i.key, i.title, i.assignee, i.sprint].some((v) => v.toLowerCase().includes(q));
  const subtreeMatches = (i: WorkItem): boolean =>
    matches(i) || (childrenOf.get(i.id) ?? []).some(subtreeMatches);

  const roots = useMemo(
    () =>
      items
        .filter((i) => i.type === "epic" || (i.type === "issue" && !i.parent_id))
        .filter((i) => (filter === "all" || (filter === "epic" ? i.type === "epic" : i.type === "issue")))
        .filter(subtreeMatches)
        .sort(byKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, filter, q, childrenOf]
  );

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
    const hasKids = kids.length > 0;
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
            onClick={() => hasKids && toggle(i.id)}
            disabled={!hasKids}
          >
            {hasKids ? (expanded ? "▾" : "▸") : ""}
          </button>
          <button type="button" className="tree-main" onClick={() => setSelectedId(i.id)}>
            <span className={`type-tag type-${i.type}`}>{TYPE_LABEL[i.type]}</span>
            <span className="key">{i.key}</span>
            <span className="tree-title">{i.title}</span>
            <span className={`dot dot-${statusClass(i.status)}`} title={i.status} />
          </button>
        </div>
        {hasKids && expanded && <ul className="tree">{kids.map((k) => renderRow(k, depth + 1))}</ul>}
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
              {(["all", "epic", "issue"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={filter === f ? "seg active" : "seg"}
                  onClick={() => setFilter(f)}
                >
                  {f === "all" ? "All" : f === "epic" ? "Epics" : "Issues"}
                </button>
              ))}
            </div>
          </div>

          <ul className="tree">
            {work.loaded && items.length === 0 && <li className="muted-line">Nothing yet. Add an epic below.</li>}
            {roots.map((r) => renderRow(r, 0))}
          </ul>

          <form onSubmit={create} className="new-item">
            <select value={newType} onChange={(e) => setNewType(e.target.value as ItemType)} aria-label="Type">
              <option value="epic">Epic</option>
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

          {!selected && <p className="muted-line">Select an epic, issue, or subtask to see its details.</p>}

          {selected && (
            <ItemView
              key={selected.id}
              item={selected}
              parent={selected.parent_id ? byId.get(selected.parent_id) ?? null : null}
              columns={work.columns}
              children={childrenOf.get(selected.id) ?? []}
              docs={docs.docs.filter((d) => d.work_item_id === selected.id)}
              onSelect={setSelectedId}
              onPatch={(p) => work.update(selected.id, p)}
              onEditTitle={() => setEditingTitle(true)}
              onAddChild={async (title) => {
                const childType = CHILD_TYPE[selected.type];
                if (!childType) return;
                const id = await work.create(childType, title, selected.id, selected.quarter);
                if (id) setSelectedId(id);
              }}
              onNewDoc={async (kind) => {
                const id = await docs.create(kind, `${selected.key} ${kind === "prd" ? "PRD" : "notes"}`, selected.id);
                if (id) router.push(`/docs/${id}`);
              }}
              onDelete={async () => {
                if (!window.confirm(`Delete ${selected.key} and everything under it?`)) return;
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
  children,
  docs,
  onSelect,
  onPatch,
  onEditTitle,
  onAddChild,
  onNewDoc,
  onDelete,
}: {
  item: WorkItem;
  parent: WorkItem | null;
  columns: string[];
  children: WorkItem[];
  docs: { id: string; kind: "prd" | "note" | "doc"; title: string }[];
  onSelect: (id: string) => void;
  onPatch: (p: Partial<WorkItem>) => void;
  onEditTitle: () => void;
  onAddChild: (title: string) => void;
  onNewDoc: (kind: "prd" | "note" | "doc") => void;
  onDelete: () => void;
}) {
  const [childTitle, setChildTitle] = useState("");
  const childLabel = item.type === "epic" ? "Issues" : item.type === "issue" ? "Subtasks" : null;
  const quarters = quarterOptions();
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
          <SavedInput
            value={item.assignee}
            placeholder="Unassigned"
            label="Assignee"
            onSave={(v) => onPatch({ assignee: v })}
          />
        </label>
        <label className="field">
          <span className="field-label">Sprint</span>
          <SavedInput value={item.sprint} placeholder="None" label="Sprint" onSave={(v) => onPatch({ sprint: v })} />
        </label>
        {item.type !== "subtask" && (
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

      {item.type !== "subtask" && (
        <div className="block">
          <h3 className="block-title">Requester visibility</h3>
          <label className="check">
            <input type="checkbox" checked={item.is_public} onChange={(e) => onPatch({ is_public: e.target.checked })} />
            {item.type === "epic"
              ? "Show this epic's planned quarter, progress, and public issues to linked requesters"
              : "Show this issue as a task to requesters linked to its epic"}
          </label>
          {item.type === "epic" && (
            <SavedArea
              value={item.public_summary}
              placeholder="A short, public summary requesters will read"
              label="Public summary"
              onSave={(v) => onPatch({ public_summary: v })}
            />
          )}
        </div>
      )}

      <div className="block">
        <div className="block-head">
          <h3 className="block-title">
            Docs <span className="count">{docs.length}</span>
          </h3>
          <div className="doc-actions">
            <button type="button" className="link" onClick={() => onNewDoc("prd")}>
              + PRD
            </button>
            <button type="button" className="link" onClick={() => onNewDoc("note")}>
              + Note
            </button>
          </div>
        </div>
        {docs.length > 0 && (
          <ul className="list-plain">
            {docs.map((d) => (
              <li key={d.id}>
                <Link href={`/docs/${d.id}`} className="doc-row">
                  <span className="type-tag">{DOC_LABEL[d.kind]}</span>
                  <span>{d.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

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
              placeholder={`Add ${item.type === "epic" ? "an issue" : "a subtask"}`}
              aria-label={`New ${item.type === "epic" ? "issue" : "subtask"} title`}
            />
            <button type="submit">Add</button>
          </form>
        </div>
      )}

      <div className="block">
        <Comments itemId={item.id} />
      </div>

      <div className="footer-actions">
        <button type="button" className="danger-link" onClick={onDelete}>
          Delete {TYPE_LABEL[item.type].toLowerCase()}
        </button>
      </div>
    </>
  );
}
