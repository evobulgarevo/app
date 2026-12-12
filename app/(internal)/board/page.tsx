"use client";

import { useMemo, useState } from "react";
import { DEFAULT_COLUMNS, MAX_COLUMNS, TYPE_LABEL, WorkItem, byKey, useWork } from "@/lib/board";
import { StatusSelect } from "@/components/ui";

export default function BoardPage() {
  const work = useWork();
  const { columns } = work;
  const [epicFilter, setEpicFilter] = useState("all");
  const [overCol, setOverCol] = useState<string | null>(null);
  const [newCol, setNewCol] = useState("");
  const [colMsg, setColMsg] = useState("");

  const epics = useMemo(() => work.items.filter((i) => i.type === "epic").sort(byKey), [work.items]);

  // Issues and subtasks appear on the board; epics are planned on the roadmap.
  const cards = useMemo(() => {
    const byId = new Map(work.items.map((i) => [i.id, i]));
    return work.items
      .filter((i) => i.type !== "epic")
      .filter((i) => {
        if (epicFilter === "all") return true;
        if (i.type === "issue") return i.parent_id === epicFilter;
        const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
        return parent?.parent_id === epicFilter;
      });
  }, [work.items, epicFilter]);

  function move(item: WorkItem, status: string) {
    if (item.status !== status) work.update(item.id, { status });
  }

  function onDrop(e: React.DragEvent, status: string) {
    e.preventDefault();
    setOverCol(null);
    const id = e.dataTransfer.getData("text/plain");
    const item = cards.find((c) => c.id === id);
    if (item) move(item, status);
  }

  function onAddColumn(e: React.FormEvent) {
    e.preventDefault();
    const name = newCol.trim();
    if (!name) return;
    if (columns.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setColMsg("That column already exists.");
      return;
    }
    if (columns.length >= MAX_COLUMNS) {
      setColMsg(`Up to ${MAX_COLUMNS} columns.`);
      return;
    }
    const idx = columns.indexOf("Done");
    const next = [...columns];
    if (idx === -1) next.push(name);
    else next.splice(idx, 0, name);
    work.saveColumns(next);
    setNewCol("");
    setColMsg("");
  }

  function onRemoveColumn(name: string) {
    const n = cards.filter((c) => c.status === name).length;
    const msg = n > 0 ? `Remove "${name}"? Its ${n} item(s) will move to "${columns[0]}".` : `Remove "${name}"?`;
    if (!window.confirm(msg)) return;
    for (const c of cards) if (c.status === name) move(c, columns[0]);
    work.saveColumns(columns.filter((c) => c !== name));
  }

  return (
    <>
      <h1 className="page-title">Board</h1>

      <div className="board-bar">
        <select value={epicFilter} onChange={(e) => setEpicFilter(e.target.value)} aria-label="Filter by epic">
          <option value="all">All epics</option>
          {epics.map((e) => (
            <option key={e.id} value={e.id}>
              {e.key} {e.title}
            </option>
          ))}
        </select>
        <span className="board-meta">
          {columns.length} of {MAX_COLUMNS} columns · drag cards between columns
        </span>
      </div>

      {work.error && <p className="error">{work.error}</p>}

      <div className="board">
        {columns.map((col) => {
          const colCards = cards.filter((c) => c.status === col);
          const removable = !DEFAULT_COLUMNS.includes(col);
          return (
            <section
              key={col}
              aria-label={`${col} column`}
              className={overCol === col ? "column drop" : "column"}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col);
              }}
              onDragLeave={() => setOverCol(null)}
              onDrop={(e) => onDrop(e, col)}
            >
              <header className="column-head">
                <span className="column-name">{col}</span>
                <span className="count">{colCards.length}</span>
                {removable && (
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Remove ${col} column`}
                    title="Remove column"
                    onClick={() => onRemoveColumn(col)}
                  >
                    ×
                  </button>
                )}
              </header>

              <ul className="cards">
                {colCards.map((c) => (
                  <li
                    key={c.id}
                    className="card"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", c.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                  >
                    <div className="card-line">
                      <span className="key">{c.key}</span>
                      <span className={`type-tag type-${c.type}`}>{TYPE_LABEL[c.type]}</span>
                    </div>
                    <div className="card-title">{c.title}</div>
                    <div className="card-foot">
                      <span className="row-meta">{c.priority}</span>
                      <span className="row-meta">{c.assignee || "Unassigned"}</span>
                      <StatusSelect
                        value={c.status}
                        options={columns}
                        label={`Status for ${c.key}`}
                        onChange={(st) => move(c, st)}
                      />
                    </div>
                  </li>
                ))}
                {colCards.length === 0 && <li className="empty-col">Drop items here</li>}
              </ul>
            </section>
          );
        })}

        {columns.length < MAX_COLUMNS && (
          <form className="column add-column" onSubmit={onAddColumn}>
            <input
              value={newCol}
              maxLength={24}
              placeholder="New column, e.g. QA"
              aria-label="New column name"
              onChange={(e) => setNewCol(e.target.value)}
            />
            <button type="submit">Add column</button>
            {colMsg && <p className="muted-line">{colMsg}</p>}
          </form>
        )}
      </div>
    </>
  );
}
