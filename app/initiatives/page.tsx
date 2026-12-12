"use client";

import { useEffect, useMemo, useState } from "react";

type Task = { id: string; title: string; done: boolean };
type Initiative = {
  id: string;
  name: string;
  description: string;
  tasks: Task[];
};

const STORAGE_KEY = "boffo-initiatives-v1";

const newId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export default function InitiativesPage() {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTask, setNewTask] = useState("");

  // Load saved initiatives from this browser once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setInitiatives(JSON.parse(raw));
    } catch {
      // Ignore corrupt data and start empty.
    }
    setLoaded(true);
  }, []);

  // Save whenever the list changes, after the initial load.
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(initiatives));
  }, [initiatives, loaded]);

  const selected = useMemo(
    () => initiatives.find((i) => i.id === selectedId) ?? null,
    [initiatives, selectedId]
  );

  function patchSelected(patch: Partial<Initiative>) {
    setInitiatives((prev) =>
      prev.map((i) => (i.id === selectedId ? { ...i, ...patch } : i))
    );
  }

  function addInitiative(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const item: Initiative = { id: newId(), name, description: "", tasks: [] };
    setInitiatives((prev) => [...prev, item]);
    setSelectedId(item.id);
    setNewName("");
  }

  function deleteInitiative(id: string) {
    if (!window.confirm("Delete this initiative and its tasks?")) return;
    setInitiatives((prev) => prev.filter((i) => i.id !== id));
    setSelectedId(null);
  }

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    const title = newTask.trim();
    if (!title || !selected) return;
    patchSelected({
      tasks: [...selected.tasks, { id: newId(), title, done: false }],
    });
    setNewTask("");
  }

  function toggleTask(taskId: string) {
    if (!selected) return;
    patchSelected({
      tasks: selected.tasks.map((t) =>
        t.id === taskId ? { ...t, done: !t.done } : t
      ),
    });
  }

  function deleteTask(taskId: string) {
    if (!selected) return;
    patchSelected({ tasks: selected.tasks.filter((t) => t.id !== taskId) });
  }

  return (
    <>
      <h1>Initiatives</h1>
      <p className="lead">Log initiatives and the tasks under each one.</p>

      <div className="initiatives-grid">
        <aside className="panel list-panel">
          <form onSubmit={addInitiative} className="inline-form">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New initiative"
              aria-label="New initiative name"
            />
            <button type="submit">Add</button>
          </form>

          <ul className="item-list">
            {initiatives.length === 0 && (
              <li className="empty">No initiatives yet.</li>
            )}
            {initiatives.map((i) => {
              const done = i.tasks.filter((t) => t.done).length;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    className={
                      i.id === selectedId ? "item-button active" : "item-button"
                    }
                    onClick={() => setSelectedId(i.id)}
                  >
                    <span className="item-name">{i.name}</span>
                    <span className="item-meta">
                      {done}/{i.tasks.length} tasks
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="panel detail-panel">
          {!selected && (
            <p className="empty">Select an initiative to see its details.</p>
          )}

          {selected && (
            <>
              <div className="detail-header">
                <input
                  className="title-input"
                  value={selected.name}
                  onChange={(e) => patchSelected({ name: e.target.value })}
                  aria-label="Initiative name"
                />
                <button
                  type="button"
                  className="danger"
                  onClick={() => deleteInitiative(selected.id)}
                >
                  Delete
                </button>
              </div>

              <label className="field-label" htmlFor="description">
                Details
              </label>
              <textarea
                id="description"
                rows={4}
                value={selected.description}
                onChange={(e) => patchSelected({ description: e.target.value })}
                placeholder="What is this initiative about?"
              />

              <h2>Tasks</h2>
              <form onSubmit={addTask} className="inline-form">
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Add a task"
                  aria-label="New task"
                />
                <button type="submit">Add task</button>
              </form>

              <ul className="task-list">
                {selected.tasks.length === 0 && (
                  <li className="empty">No tasks yet.</li>
                )}
                {selected.tasks.map((t) => (
                  <li key={t.id} className={t.done ? "task done" : "task"}>
                    <label>
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={() => toggleTask(t.id)}
                      />
                      <span>{t.title}</span>
                    </label>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => deleteTask(t.id)}
                      aria-label={`Delete task ${t.title}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}
