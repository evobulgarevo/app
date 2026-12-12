"use client";

import { useState } from "react";
import { DEFAULT_COLUMNS, Initiative, MAX_COLUMNS, Priority, useBoard } from "@/lib/board";
import { StatusSelect } from "@/components/initiatives-ui";

type Card = {
  kind: "init" | "sub";
  id: string;
  parentId: string | null;
  key: string;
  title: string;
  status: string;
  priority: Priority;
  assignee: string;
};

// Initiatives and sub-initiatives both appear as cards.
function cardsOf(initiatives: Initiative[]): Card[] {
  const out: Card[] = [];
  for (const i of initiatives) {
    out.push({
      kind: "init",
      id: i.id,
      parentId: null,
      key: i.key,
      title: i.title,
      status: i.status,
      priority: i.priority,
      assignee: i.assignee,
    });
    for (const s of i.sub_initiatives) {
      out.push({
        kind: "sub",
        id: s.id,
        parentId: i.id,
        key: s.key,
        title: s.title,
        status: s.status,
        priority: s.priority,
        assignee: s.assignee,
      });
    }
  }
  return out;
}

export default function KanbanPage() {
  const board = useBoard();
  const { columns } = board;
  const [overCol, setOverCol] = useState<string | null>(null);
  const [newCol, setNewCol] = useState("");
  const [colMsg, setColMsg] = useState("");

  const cards = cardsOf(board.initiatives);

  function moveCard(card: Card, status: string) {
    if (card.status === status) return;
    if (card.kind === "init") board.updateInitiative(card.id, { status });
    else board.updateSub(card.id, { status });
  }

  function onDrop(e: React.DragEvent, status: string) {
    e.preventDefault();
    setOverCol(null);
    const id = e.dataTransfer.getData("text/plain");
    const card = cards.find((c) => c.id === id);
    if (card) moveCard(card, status);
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
    // New columns go just before "Done".
    const idx = columns.indexOf("Done");
    const next = [...columns];
    if (idx === -1) next.push(name);
    else next.splice(idx, 0, name);
    board.saveColumns(next);
    setNewCol("");
    setColMsg("");
  }

  function onRemoveColumn(name: string) {
    const count = cards.filter((c) => c.status === name).length;
    const msg =
      count > 0
        ? `Remove "${name}"? Its ${count} item(s) will move to "${columns[0]}".`
        : `Remove "${name}"?`;
    if (!window.confirm(msg)) return;
    const first = columns[0];
    // Move items out of the removed column before removing it.
    for (const c of cards) {
      if (c.status === name) moveCard(c, first);
    }
    board.saveColumns(columns.filter((c) => c !== name));
  }

  return (
    <>
      <h1 className="page-title">Kanban</h1>
      <p className="board-meta">
        {columns.length} of {MAX_COLUMNS} columns · drag cards between columns
      </p>

      {board.error && <p className="error">{board.error}</p>}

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
                      <span className="card-kind">{c.kind === "init" ? "Initiative" : "Sub-initiative"}</span>
                    </div>
                    <div className="card-title">{c.title}</div>
                    <div className="card-foot">
                      <span className="row-meta">{c.priority}</span>
                      <span className="row-meta">{c.assignee || "Unassigned"}</span>
                      <StatusSelect
                        value={c.status}
                        options={columns}
                        label={`Status for ${c.key}`}
                        onChange={(st) => moveCard(c, st)}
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
