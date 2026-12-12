"use client";

import { useMemo, useState } from "react";
import {
  Initiative,
  Sub,
  newId,
  nowIso,
  statusClass,
  updateInit,
  updateSub,
  useInitiativeStore,
  fieldsFrom,
} from "@/lib/initiatives";
import {
  AutoGrow,
  Comments,
  Meta,
  StatusSelect,
  TitleDialog,
} from "@/components/initiatives-ui";

export default function InitiativesPage() {
  const { store, setStore } = useInitiativeStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ kind: "init" | "sub"; title: string } | null>(null);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newSub, setNewSub] = useState("");

  const initiatives = store.initiatives;

  const selected = useMemo(
    () => initiatives.find((i) => i.id === selectedId) ?? null,
    [initiatives, selectedId]
  );

  const selectedSub = useMemo(
    () => selected?.subs.find((s) => s.id === selectedSubId) ?? null,
    [selected, selectedSubId]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initiatives;
    return initiatives.filter((i) =>
      [
        i.key,
        i.name,
        i.description,
        i.assignee,
        i.sprint,
        i.priority,
        ...i.subs.flatMap((s) => [s.key, s.name, s.description, s.assignee, s.sprint]),
      ].some((v) => v.toLowerCase().includes(q))
    );
  }, [initiatives, query]);

  function patchInit(id: string, patch: Partial<Initiative>) {
    setStore((s) => updateInit(s, id, patch));
  }

  function patchSub(subId: string, patch: Partial<Sub>) {
    if (!selected) return;
    const parentId = selected.id;
    setStore((s) => updateSub(s, parentId, subId, patch));
  }

  function selectInitiative(id: string) {
    setSelectedId(id);
    setSelectedSubId(null);
  }

  function addInitiative(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const seq = store.initSeq + 1;
    const now = nowIso();
    const item: Initiative = {
      id: newId(),
      key: `INIT-${seq}`,
      name,
      status: store.columns[0],
      description: "",
      subSeq: 0,
      subs: [],
      createdAt: now,
      updatedAt: now,
      ...fieldsFrom({}),
    };
    setStore((s) => ({ ...s, initSeq: seq, initiatives: [...s.initiatives, item] }));
    selectInitiative(item.id);
    setNewName("");
  }

  function deleteInitiative(id: string) {
    if (!window.confirm("Delete this initiative and all its sub-initiatives?")) return;
    setStore((s) => ({ ...s, initiatives: s.initiatives.filter((i) => i.id !== id) }));
    setSelectedId(null);
    setSelectedSubId(null);
  }

  function addSub(e: React.FormEvent) {
    e.preventDefault();
    const name = newSub.trim();
    if (!name || !selected) return;
    const n = selected.subSeq + 1;
    const now = nowIso();
    const sub: Sub = {
      id: newId(),
      key: `${selected.key}.${n}`,
      name,
      status: store.columns[0],
      description: "",
      createdAt: now,
      updatedAt: now,
      ...fieldsFrom({}),
    };
    const parentId = selected.id;
    setStore((s) => ({
      ...s,
      initiatives: s.initiatives.map((i) =>
        i.id === parentId
          ? { ...i, subSeq: n, subs: [...i.subs, sub] }
          : i
      ),
    }));
    setNewSub("");
  }

  function deleteSub(subId: string) {
    if (!selected) return;
    if (!window.confirm("Delete this sub-initiative?")) return;
    const parentId = selected.id;
    setStore((s) => ({
      ...s,
      initiatives: s.initiatives.map((i) =>
        i.id === parentId ? { ...i, subs: i.subs.filter((x) => x.id !== subId) } : i
      ),
    }));
    setSelectedSubId(null);
  }

  function saveTitle(title: string) {
    if (!selected || !editing) return;
    if (editing.kind === "init") {
      patchInit(selected.id, { name: title });
    } else if (selectedSub) {
      patchSub(selectedSub.id, { name: title });
    }
  }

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
            {initiatives.length === 0 && (
              <li className="muted-line">No initiatives yet.</li>
            )}
            {initiatives.length > 0 && visible.length === 0 && (
              <li className="muted-line">No matches.</li>
            )}
            {visible.map((i) => {
              const done = i.subs.filter((s) => s.status === "Done").length;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    className={i.id === selectedId ? "initiative-item active" : "initiative-item"}
                    onClick={() => selectInitiative(i.id)}
                  >
                    <span className="line">
                      <span className="key">{i.key}</span>
                      <span className="item-title">{i.name}</span>
                    </span>
                    <span className="item-meta">
                      {i.status} · {i.priority} · {done}/{i.subs.length} done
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
              aria-label="New initiative name"
            />
            <button type="submit">Add</button>
          </form>
        </aside>

        <section className="detail">
          {!selected && (
            <p className="muted-line">Select an initiative to see its details.</p>
          )}

          {selected && !selectedSub && (
            <>
              <div className="title-row">
                <span className="key">{selected.key}</span>
                <h2 className="title">{selected.name}</h2>
                <button
                  type="button"
                  className="edit-btn"
                  aria-label="Edit title"
                  title="Edit title"
                  onClick={() => setEditing({ kind: "init", title: selected.name })}
                >
                  ✎
                </button>
                <StatusSelect
                  value={selected.status}
                  options={store.columns}
                  label="Initiative status"
                  onChange={(st) => patchInit(selected.id, { status: st })}
                />
              </div>

              <Meta
                priority={selected.priority}
                assignee={selected.assignee}
                sprint={selected.sprint}
                onChange={(p) => patchInit(selected.id, p)}
              />

              <div className="block">
                <h3 className="block-title">Description</h3>
                <AutoGrow
                  value={selected.description}
                  placeholder="Add a description"
                  label="Initiative description"
                  onChange={(v) => patchInit(selected.id, { description: v })}
                />
              </div>

              <div className="block">
                <h3 className="block-title">
                  Sub-initiatives <span className="count">{selected.subs.length}</span>
                </h3>
                {selected.subs.length > 0 && (
                  <ul className="sub-list">
                    {selected.subs.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          className={s.status === "Done" ? "sub-row done" : "sub-row"}
                          onClick={() => setSelectedSubId(s.id)}
                        >
                          <span className="key">{s.key}</span>
                          <span className="row-title">{s.name}</span>
                          <span className="row-meta">{s.priority}</span>
                          <span className="row-meta">{s.assignee || "—"}</span>
                          <span className={`pill pill-${statusClass(s.status)}`}>{s.status}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={addSub} className="add-row">
                  <input
                    value={newSub}
                    onChange={(e) => setNewSub(e.target.value)}
                    placeholder="Add a sub-initiative"
                    aria-label="New sub-initiative name"
                  />
                  <button type="submit">Add</button>
                </form>
              </div>

              <div className="block">
                <Comments
                  comments={selected.comments}
                  onChange={(c) => patchInit(selected.id, { comments: c })}
                />
              </div>

              <div className="footer-actions">
                <button type="button" className="danger-link" onClick={() => deleteInitiative(selected.id)}>
                  Delete initiative
                </button>
              </div>
            </>
          )}

          {selected && selectedSub && (
            <>
              <nav className="crumb">
                <button type="button" className="link" onClick={() => setSelectedSubId(null)}>
                  ← {selected.key} {selected.name}
                </button>
              </nav>

              <div className="title-row">
                <span className="key">{selectedSub.key}</span>
                <h2 className="title">{selectedSub.name}</h2>
                <button
                  type="button"
                  className="edit-btn"
                  aria-label="Edit title"
                  title="Edit title"
                  onClick={() => setEditing({ kind: "sub", title: selectedSub.name })}
                >
                  ✎
                </button>
                <StatusSelect
                  value={selectedSub.status}
                  options={store.columns}
                  label="Sub-initiative status"
                  onChange={(st) => patchSub(selectedSub.id, { status: st })}
                />
              </div>

              <Meta
                priority={selectedSub.priority}
                assignee={selectedSub.assignee}
                sprint={selectedSub.sprint}
                onChange={(p) => patchSub(selectedSub.id, p)}
              />

              <div className="block">
                <h3 className="block-title">Description</h3>
                <AutoGrow
                  value={selectedSub.description}
                  placeholder="Add a description"
                  label="Sub-initiative description"
                  onChange={(v) => patchSub(selectedSub.id, { description: v })}
                />
              </div>

              <div className="block">
                <Comments
                  comments={selectedSub.comments}
                  onChange={(c) => patchSub(selectedSub.id, { comments: c })}
                />
              </div>

              <div className="footer-actions">
                <button type="button" className="danger-link" onClick={() => deleteSub(selectedSub.id)}>
                  Delete sub-initiative
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {editing && (
        <TitleDialog
          title={editing.title}
          onSave={saveTitle}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
