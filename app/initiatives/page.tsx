"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Status = "To do" | "In progress" | "Done";
const STATUSES: Status[] = ["To do", "In progress", "Done"];

type Priority = "Critical" | "High" | "Medium" | "Low";
const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

type Comment = { id: string; text: string; at: string };

type Fields = {
  priority: Priority;
  assignee: string;
  sprint: string;
  comments: Comment[];
};

type Sub = Fields & {
  id: string;
  key: string;
  name: string;
  status: Status;
  description: string;
};

type Initiative = Fields & {
  id: string;
  key: string;
  name: string;
  status: Status;
  description: string;
  subSeq: number;
  subs: Sub[];
};

type Store = { initSeq: number; initiatives: Initiative[] };

const STORAGE_KEY = "boffo-initiatives-v2";
const OLD_KEY = "boffo-initiatives-v1";

const newId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

const keyNumber = (key: string) => {
  const m = /^INIT-(\d+)/.exec(key);
  return m ? parseInt(m[1], 10) : 0;
};

const statusClass = (s: Status) => s.toLowerCase().replace(/ /g, "-");

// Shared defaults for the Jira-style fields, so older data still loads.
function fieldsFrom(x: any): Fields {
  return {
    priority: PRIORITIES.includes(x.priority) ? x.priority : "Medium",
    assignee: x.assignee ?? "",
    sprint: x.sprint ?? "",
    comments: Array.isArray(x.comments) ? x.comments : [],
  };
}

// Normalise stored data. Older versions kept plain "tasks"; those become
// sub-initiatives so nothing is lost.
function normalize(raw: any): Store {
  const list: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.initiatives)
    ? raw.initiatives
    : [];
  let seq = Array.isArray(raw) ? 0 : raw?.initSeq ?? 0;

  const initiatives: Initiative[] = list.map((item) => {
    const key: string = item.key ?? `INIT-${++seq}`;
    seq = Math.max(seq, keyNumber(key));

    const rawSubs: any[] = Array.isArray(item.subs)
      ? item.subs
      : Array.isArray(item.tasks)
      ? item.tasks.map((t: any) => ({
          id: t.id,
          name: t.title,
          status: t.done ? "Done" : "To do",
          description: "",
        }))
      : [];

    const subs: Sub[] = rawSubs.map((s, idx) => ({
      id: s.id ?? newId(),
      key: s.key ?? `${key}.${idx + 1}`,
      name: s.name ?? "",
      status: STATUSES.includes(s.status) ? s.status : "To do",
      description: s.description ?? "",
      ...fieldsFrom(s),
    }));

    return {
      id: item.id ?? newId(),
      key,
      name: item.name ?? "",
      status: STATUSES.includes(item.status) ? item.status : "To do",
      description: item.description ?? "",
      subSeq: Math.max(item.subSeq ?? 0, subs.length),
      subs,
      ...fieldsFrom(item),
    };
  });

  return { initSeq: seq, initiatives };
}

function loadStore(): Store {
  try {
    const v2 = localStorage.getItem(STORAGE_KEY);
    if (v2) return normalize(JSON.parse(v2));
    const v1 = localStorage.getItem(OLD_KEY);
    if (v1) return normalize(JSON.parse(v1));
  } catch {
    // Corrupt data: start empty.
  }
  return { initSeq: 0, initiatives: [] };
}

/* ---------- small pieces ---------- */

// Textarea that grows with its content, so it never needs scrolling.
function AutoGrow({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      className="autogrow"
      value={value}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function StatusSelect({
  value,
  onChange,
  label,
}: {
  value: Status;
  onChange: (s: Status) => void;
  label: string;
}) {
  return (
    <select
      className={`status status-${statusClass(value)}`}
      value={value}
      onChange={(e) => onChange(e.target.value as Status)}
      aria-label={label}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

function Meta({
  priority,
  assignee,
  sprint,
  onChange,
}: {
  priority: Priority;
  assignee: string;
  sprint: string;
  onChange: (p: Partial<Fields>) => void;
}) {
  return (
    <div className="meta">
      <label className="field">
        <span className="field-label">Priority</span>
        <select
          value={priority}
          onChange={(e) => onChange({ priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">Assignee</span>
        <input
          value={assignee}
          placeholder="Unassigned"
          onChange={(e) => onChange({ assignee: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="field-label">Sprint</span>
        <input
          value={sprint}
          placeholder="None"
          onChange={(e) => onChange({ sprint: e.target.value })}
        />
      </label>
    </div>
  );
}

// Dialog for editing a title. Opens on demand; the title is never edited in place.
function TitleDialog({
  title,
  onSave,
  onClose,
}: {
  title: string;
  onSave: (t: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(title);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = draft.trim();
    if (t) onSave(t);
    onClose();
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Edit title"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <label className="field-label" htmlFor="title-draft">
          Title
        </label>
        <input
          id="title-draft"
          className="dialog-input"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

function Comments({
  comments,
  onChange,
}: {
  comments: Comment[];
  onChange: (c: Comment[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onChange([...comments, { id: newId(), text, at: new Date().toISOString() }]);
    setDraft("");
  }

  return (
    <div>
      <h3 className="block-title">
        Comments <span className="count">{comments.length}</span>
      </h3>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div className="comment-head">
                <span className="comment-time">
                  {new Date(c.at).toLocaleString()}
                </span>
                <button
                  type="button"
                  className="ghost"
                  aria-label="Delete comment"
                  onClick={() => onChange(comments.filter((x) => x.id !== c.id))}
                >
                  ×
                </button>
              </div>
              <div className="comment-text">{c.text}</div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="add-row">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a comment"
          aria-label="New comment"
        />
        <button type="submit">Comment</button>
      </form>
    </div>
  );
}

/* ---------- page ---------- */

export default function InitiativesPage() {
  const [store, setStore] = useState<Store>({ initSeq: 0, initiatives: [] });
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ kind: "init" | "sub"; title: string } | null>(null);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newSub, setNewSub] = useState("");

  useEffect(() => {
    setStore(loadStore());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }, [store, loaded]);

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
        ...i.subs.flatMap((s) => [
          s.key,
          s.name,
          s.description,
          s.assignee,
          s.sprint,
        ]),
      ].some((v) => v.toLowerCase().includes(q))
    );
  }, [initiatives, query]);

  function patchInit(id: string, patch: Partial<Initiative>) {
    setStore((s) => ({
      ...s,
      initiatives: s.initiatives.map((i) =>
        i.id === id ? { ...i, ...patch } : i
      ),
    }));
  }

  function patchSub(subId: string, patch: Partial<Sub>) {
    if (!selected) return;
    patchInit(selected.id, {
      subs: selected.subs.map((s) =>
        s.id === subId ? { ...s, ...patch } : s
      ),
    });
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
    const item: Initiative = {
      id: newId(),
      key: `INIT-${seq}`,
      name,
      status: "To do",
      description: "",
      subSeq: 0,
      subs: [],
      ...fieldsFrom({}),
    };
    setStore((s) => ({ initSeq: seq, initiatives: [...s.initiatives, item] }));
    selectInitiative(item.id);
    setNewName("");
  }

  function deleteInitiative(id: string) {
    if (!window.confirm("Delete this initiative and all its sub-initiatives?"))
      return;
    setStore((s) => ({
      ...s,
      initiatives: s.initiatives.filter((i) => i.id !== id),
    }));
    setSelectedId(null);
    setSelectedSubId(null);
  }

  function addSub(e: React.FormEvent) {
    e.preventDefault();
    const name = newSub.trim();
    if (!name || !selected) return;
    const n = selected.subSeq + 1;
    const sub: Sub = {
      id: newId(),
      key: `${selected.key}.${n}`,
      name,
      status: "To do",
      description: "",
      ...fieldsFrom({}),
    };
    patchInit(selected.id, { subSeq: n, subs: [...selected.subs, sub] });
    setNewSub("");
  }

  function deleteSub(subId: string) {
    if (!selected) return;
    if (!window.confirm("Delete this sub-initiative?")) return;
    patchInit(selected.id, {
      subs: selected.subs.filter((s) => s.id !== subId),
    });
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
                    className={
                      i.id === selectedId ? "initiative-item active" : "initiative-item"
                    }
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
                          <span className={`pill pill-${statusClass(s.status)}`}>
                            {s.status}
                          </span>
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
                <button
                  type="button"
                  className="danger-link"
                  onClick={() => deleteInitiative(selected.id)}
                >
                  Delete initiative
                </button>
              </div>
            </>
          )}

          {selected && selectedSub && (
            <>
              <nav className="crumb">
                <button
                  type="button"
                  className="link"
                  onClick={() => setSelectedSubId(null)}
                >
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
                  onClick={() =>
                    setEditing({ kind: "sub", title: selectedSub.name })
                  }
                >
                  ✎
                </button>
                <StatusSelect
                  value={selectedSub.status}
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
                <button
                  type="button"
                  className="danger-link"
                  onClick={() => deleteSub(selectedSub.id)}
                >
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
