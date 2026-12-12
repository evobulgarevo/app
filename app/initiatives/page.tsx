"use client";

import { useEffect, useMemo, useState } from "react";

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
    onChange([
      ...comments,
      { id: newId(), text, at: new Date().toISOString() },
    ]);
    setDraft("");
  }

  return (
    <div className="comments">
      <div className="field-label">Comments</div>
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
      <form onSubmit={add} className="inline-form">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a comment"
          aria-label="New comment"
        />
        <button type="submit">Comment</button>
      </form>
    </div>
  );
}

export default function InitiativesPage() {
  const [store, setStore] = useState<Store>({ initSeq: 0, initiatives: [] });
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openSubId, setOpenSubId] = useState<string | null>(null);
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
    setSelectedId(item.id);
    setOpenSubId(null);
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
    patchInit(selected.id, {
      subs: selected.subs.filter((s) => s.id !== subId),
    });
  }

  return (
    <>
      <h1>Initiatives</h1>
      <p className="lead">Track initiatives and their sub-initiatives.</p>

      <div className="initiatives-grid">
        <aside className="list-panel">
          <input
            type="search"
            className="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search key, name, assignee, sprint"
            aria-label="Search initiatives"
          />

          <ul className="item-list">
            {initiatives.length === 0 && (
              <li className="empty">No initiatives yet.</li>
            )}
            {initiatives.length > 0 && visible.length === 0 && (
              <li className="empty">No matches.</li>
            )}
            {visible.map((i) => {
              const done = i.subs.filter((s) => s.status === "Done").length;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    className={
                      i.id === selectedId ? "item-button active" : "item-button"
                    }
                    onClick={() => {
                      setSelectedId(i.id);
                      setOpenSubId(null);
                    }}
                  >
                    <span className="key">{i.key}</span>
                    <span className="item-name">{i.name}</span>
                    <span className="item-meta">
                      {i.status} · {i.priority} · {done}/{i.subs.length} done
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <form onSubmit={addInitiative} className="inline-form">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New initiative"
              aria-label="New initiative name"
            />
            <button type="submit">Add</button>
          </form>
        </aside>

        <section className="detail-panel">
          {!selected && (
            <p className="empty">Select an initiative to see its details.</p>
          )}

          {selected && (
            <>
              <div className="detail-header">
                <span className="key">{selected.key}</span>
                <input
                  className="title-input"
                  value={selected.name}
                  onChange={(e) =>
                    patchInit(selected.id, { name: e.target.value })
                  }
                  aria-label="Initiative name"
                />
                <select
                  className="status-select"
                  value={selected.status}
                  onChange={(e) =>
                    patchInit(selected.id, {
                      status: e.target.value as Status,
                    })
                  }
                  aria-label="Initiative status"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="danger"
                  onClick={() => deleteInitiative(selected.id)}
                >
                  Delete
                </button>
              </div>

              <div className="meta-row">
                <label className="field">
                  <span className="field-label">Priority</span>
                  <select
                    className="status-select"
                    value={selected.priority}
                    onChange={(e) =>
                      patchInit(selected.id, {
                        priority: e.target.value as Priority,
                      })
                    }
                    aria-label="Initiative priority"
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
                    value={selected.assignee}
                    onChange={(e) =>
                      patchInit(selected.id, { assignee: e.target.value })
                    }
                    placeholder="Unassigned"
                    aria-label="Initiative assignee"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Sprint</span>
                  <input
                    value={selected.sprint}
                    onChange={(e) =>
                      patchInit(selected.id, { sprint: e.target.value })
                    }
                    placeholder="No sprint"
                    aria-label="Initiative sprint"
                  />
                </label>
              </div>

              <textarea
                rows={3}
                value={selected.description}
                onChange={(e) =>
                  patchInit(selected.id, { description: e.target.value })
                }
                placeholder="Details"
                aria-label="Initiative details"
              />

              <h2>
                Sub-initiatives{" "}
                <span className="count">{selected.subs.length}</span>
              </h2>
              <form onSubmit={addSub} className="inline-form">
                <input
                  value={newSub}
                  onChange={(e) => setNewSub(e.target.value)}
                  placeholder="Add sub-initiative"
                  aria-label="New sub-initiative name"
                />
                <button type="submit">Add</button>
              </form>

              <ul className="sub-list">
                {selected.subs.length === 0 && (
                  <li className="empty">None yet.</li>
                )}
                {selected.subs.map((s) => {
                  const open = openSubId === s.id;
                  return (
                    <li
                      key={s.id}
                      className={s.status === "Done" ? "sub-row done" : "sub-row"}
                    >
                      <div className="sub-main">
                        <button
                          type="button"
                          className="ghost toggle"
                          onClick={() => setOpenSubId(open ? null : s.id)}
                          aria-expanded={open}
                          aria-label={`Toggle details for ${s.key}`}
                        >
                          {open ? "Hide" : "Details"}
                        </button>
                        <span className="key">{s.key}</span>
                        <input
                          className="sub-name"
                          value={s.name}
                          onChange={(e) =>
                            patchSub(s.id, { name: e.target.value })
                          }
                          aria-label={`Name for ${s.key}`}
                        />
                        <span className="item-meta">{s.priority}</span>
                        <select
                          className="status-select"
                          value={s.status}
                          onChange={(e) =>
                            patchSub(s.id, { status: e.target.value as Status })
                          }
                          aria-label={`Status for ${s.key}`}
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => deleteSub(s.id)}
                          aria-label={`Delete ${s.key}`}
                        >
                          ×
                        </button>
                      </div>

                      {open && (
                        <div className="sub-details">
                          <div className="meta-row">
                            <label className="field">
                              <span className="field-label">Priority</span>
                              <select
                                className="status-select"
                                value={s.priority}
                                onChange={(e) =>
                                  patchSub(s.id, {
                                    priority: e.target.value as Priority,
                                  })
                                }
                                aria-label={`Priority for ${s.key}`}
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
                                value={s.assignee}
                                onChange={(e) =>
                                  patchSub(s.id, { assignee: e.target.value })
                                }
                                placeholder="Unassigned"
                                aria-label={`Assignee for ${s.key}`}
                              />
                            </label>
                            <label className="field">
                              <span className="field-label">Sprint</span>
                              <input
                                value={s.sprint}
                                onChange={(e) =>
                                  patchSub(s.id, { sprint: e.target.value })
                                }
                                placeholder="No sprint"
                                aria-label={`Sprint for ${s.key}`}
                              />
                            </label>
                          </div>
                          <textarea
                            rows={2}
                            value={s.description}
                            onChange={(e) =>
                              patchSub(s.id, { description: e.target.value })
                            }
                            placeholder="Details"
                            aria-label={`Details for ${s.key}`}
                          />
                          <Comments
                            comments={s.comments}
                            onChange={(c) => patchSub(s.id, { comments: c })}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="section-gap">
                <Comments
                  comments={selected.comments}
                  onChange={(c) => patchInit(selected.id, { comments: c })}
                />
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
