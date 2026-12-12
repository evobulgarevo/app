"use client";

import { useMemo, useState } from "react";
import { Initiative, Sub, quarterLabel, quarterOptions, statusClass, useBoard } from "@/lib/board";
import { AutoGrow, Comments, Meta, StatusSelect, TitleDialog } from "@/components/initiatives-ui";

function byKey(a: { key: string }, b: { key: string }) {
  return a.key.localeCompare(b.key, undefined, { numeric: true });
}

export default function InitiativesPage() {
  const board = useBoard();
  const { initiatives, columns } = board;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ kind: "init" | "sub"; title: string } | null>(null);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newSub, setNewSub] = useState("");

  const selected = useMemo(
    () => initiatives.find((i) => i.id === selectedId) ?? null,
    [initiatives, selectedId]
  );
  const selectedSub = useMemo(
    () => selected?.sub_initiatives.find((s) => s.id === selectedSubId) ?? null,
    [selected, selectedSubId]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initiatives;
    return initiatives.filter((i) =>
      [i.key, i.title, i.assignee, i.sprint, i.quarter, i.priority].some((v) =>
        v.toLowerCase().includes(q)
      ) ||
      i.sub_initiatives.some((s) =>
        [s.key, s.title, s.assignee, s.sprint].some((v) => v.toLowerCase().includes(q))
      )
    );
  }, [initiatives, query]);

  function selectInitiative(id: string) {
    setSelectedId(id);
    setSelectedSubId(null);
  }

  async function addInitiative(e: React.FormEvent) {
    e.preventDefault();
    const title = newName.trim();
    if (!title) return;
    const id = await board.createInitiative(title);
    if (id) selectInitiative(id);
    setNewName("");
  }

  async function addSub(e: React.FormEvent) {
    e.preventDefault();
    const title = newSub.trim();
    if (!title || !selected) return;
    await board.createSub(selected.id, title);
    setNewSub("");
  }

  async function deleteInitiative(id: string) {
    if (!window.confirm("Delete this initiative and all its sub-initiatives?")) return;
    setSelectedId(null);
    setSelectedSubId(null);
    await board.deleteInitiative(id);
  }

  async function deleteSub(id: string) {
    if (!window.confirm("Delete this sub-initiative?")) return;
    setSelectedSubId(null);
    await board.deleteSub(id);
  }

  function saveTitle(title: string) {
    if (!selected || !editing) return;
    if (editing.kind === "init") board.updateInitiative(selected.id, { title });
    else if (selectedSub) board.updateSub(selectedSub.id, { title });
  }

  const quarters = quarterOptions();

  return (
    <>
      <h1 className="page-title">Initiatives</h1>

      <div className="workspace">
        <aside className="list">
          <input
            type="search"
            className="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search initiatives"
          />

          <ul className="initiative-list">
            {board.loaded && initiatives.length === 0 && <li className="muted-line">No initiatives yet.</li>}
            {initiatives.length > 0 && visible.length === 0 && <li className="muted-line">No matches.</li>}
            {visible.map((i) => {
              const done = i.sub_initiatives.filter((s) => s.status === "Done").length;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    className={i.id === selectedId ? "initiative-item active" : "initiative-item"}
                    onClick={() => selectInitiative(i.id)}
                  >
                    <span className="line">
                      <span className="key">{i.key}</span>
                      <span className="item-title">{i.title}</span>
                    </span>
                    <span className="item-meta">
                      {i.status} · {quarterLabel(i.quarter)} · {done}/{i.sub_initiatives.length} done
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <form onSubmit={addInitiative} className="add-row">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New initiative"
              aria-label="New initiative title"
            />
            <button type="submit">Add</button>
          </form>
        </aside>

        <section className="detail">
          {board.error && <p className="error">{board.error}</p>}

          {!selected && <p className="muted-line">Select an initiative to see its details.</p>}

          {selected && !selectedSub && (
            <InitiativeView
              item={selected}
              columns={columns}
              quarters={quarters}
              onEditTitle={() => setEditing({ kind: "init", title: selected.title })}
              onPatch={(patch) => board.updateInitiative(selected.id, patch)}
              onDelete={() => deleteInitiative(selected.id)}
              onOpenSub={(id) => setSelectedSubId(id)}
              newSub={newSub}
              setNewSub={setNewSub}
              onAddSub={addSub}
            />
          )}

          {selected && selectedSub && (
            <SubView
              parent={selected}
              item={selectedSub}
              columns={columns}
              onBack={() => setSelectedSubId(null)}
              onEditTitle={() => setEditing({ kind: "sub", title: selectedSub.title })}
              onPatch={(patch) => board.updateSub(selectedSub.id, patch)}
              onDelete={() => deleteSub(selectedSub.id)}
            />
          )}
        </section>
      </div>

      {editing && (
        <TitleDialog title={editing.title} onSave={saveTitle} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function InitiativeView({
  item,
  columns,
  quarters,
  onEditTitle,
  onPatch,
  onDelete,
  onOpenSub,
  newSub,
  setNewSub,
  onAddSub,
}: {
  item: Initiative;
  columns: string[];
  quarters: string[];
  onEditTitle: () => void;
  onPatch: (p: Partial<Initiative>) => void;
  onDelete: () => void;
  onOpenSub: (id: string) => void;
  newSub: string;
  setNewSub: (v: string) => void;
  onAddSub: (e: React.FormEvent) => void;
}) {
  const subs = [...item.sub_initiatives].sort(byKey);
  return (
    <>
      <div className="title-row">
        <span className="key">{item.key}</span>
        <h2 className="title">{item.title}</h2>
        <button type="button" className="edit-btn" aria-label="Edit title" title="Edit title" onClick={onEditTitle}>
          ✎
        </button>
        <StatusSelect value={item.status} options={columns} label="Initiative status" onChange={(st) => onPatch({ status: st })} />
      </div>

      <div className="meta">
        <label className="field">
          <span className="field-label">Quarter</span>
          <select value={item.quarter} onChange={(e) => onPatch({ quarter: e.target.value })}>
            <option value="">Unscheduled</option>
            {quarters.map((q) => (
              <option key={q} value={q}>
                {quarterLabel(q)}
              </option>
            ))}
          </select>
        </label>
        <Meta
          priority={item.priority}
          assignee={item.assignee}
          sprint={item.sprint}
          onChange={(p) => onPatch(p)}
        />
      </div>

      <div className="block">
        <h3 className="block-title">Internal notes · never shown to requesters</h3>
        <AutoGrow
          value={item.internal_notes}
          placeholder="Add internal notes"
          label="Internal notes"
          onChange={(v) => onPatch({ internal_notes: v })}
        />
      </div>

      <div className="block">
        <h3 className="block-title">Public summary · shown to requesters</h3>
        <label className="check">
          <input type="checkbox" checked={item.is_public} onChange={(e) => onPatch({ is_public: e.target.checked })} />
          Show this initiative and its public tasks to linked requesters
        </label>
        <AutoGrow
          value={item.public_summary}
          placeholder="What requesters will see about this initiative"
          label="Public summary"
          onChange={(v) => onPatch({ public_summary: v })}
        />
      </div>

      <div className="block">
        <h3 className="block-title">
          Sub-initiatives <span className="count">{subs.length}</span>
        </h3>
        {subs.length > 0 && (
          <ul className="sub-list">
            {subs.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={s.status === "Done" ? "sub-row done" : "sub-row"}
                  onClick={() => onOpenSub(s.id)}
                >
                  <span className="key">{s.key}</span>
                  <span className="row-title">{s.title}</span>
                  <span className="row-meta">{s.priority}</span>
                  <span className="row-meta">{s.assignee || "—"}</span>
                  <span className={`pill pill-${statusClass(s.status)}`}>{s.status}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={onAddSub} className="add-row">
          <input
            value={newSub}
            onChange={(e) => setNewSub(e.target.value)}
            placeholder="Add a sub-initiative"
            aria-label="New sub-initiative title"
          />
          <button type="submit">Add</button>
        </form>
      </div>

      <div className="block">
        <Comments targetType="initiative" targetId={item.id} />
      </div>

      <div className="footer-actions">
        <button type="button" className="danger-link" onClick={onDelete}>
          Delete initiative
        </button>
      </div>
    </>
  );
}

function SubView({
  parent,
  item,
  columns,
  onBack,
  onEditTitle,
  onPatch,
  onDelete,
}: {
  parent: Initiative;
  item: Sub;
  columns: string[];
  onBack: () => void;
  onEditTitle: () => void;
  onPatch: (p: Partial<Sub>) => void;
  onDelete: () => void;
}) {
  return (
    <>
      <nav className="crumb">
        <button type="button" className="link" onClick={onBack}>
          ← {parent.key} {parent.title}
        </button>
      </nav>

      <div className="title-row">
        <span className="key">{item.key}</span>
        <h2 className="title">{item.title}</h2>
        <button type="button" className="edit-btn" aria-label="Edit title" title="Edit title" onClick={onEditTitle}>
          ✎
        </button>
        <StatusSelect value={item.status} options={columns} label="Sub-initiative status" onChange={(st) => onPatch({ status: st })} />
      </div>

      <Meta priority={item.priority} assignee={item.assignee} sprint={item.sprint} onChange={(p) => onPatch(p)} />

      <div className="block">
        <label className="check">
          <input type="checkbox" checked={item.is_public} onChange={(e) => onPatch({ is_public: e.target.checked })} />
          Show this task to requesters linked to its initiative
        </label>
      </div>

      <div className="block">
        <h3 className="block-title">Internal notes · never shown to requesters</h3>
        <AutoGrow
          value={item.internal_notes}
          placeholder="Add internal notes"
          label="Internal notes"
          onChange={(v) => onPatch({ internal_notes: v })}
        />
      </div>

      <div className="block">
        <Comments targetType="sub" targetId={item.id} />
      </div>

      <div className="footer-actions">
        <button type="button" className="danger-link" onClick={onDelete}>
          Delete sub-initiative
        </button>
      </div>
    </>
  );
}
