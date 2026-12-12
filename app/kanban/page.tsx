"use client";

import { useState } from "react";
import {
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  Priority,
  Store,
  addColumn,
  removeColumn,
  updateInit,
  updateSub,
  useInitiativeStore,
} from "@/lib/initiatives";
import { StatusSelect } from "@/components/initiatives-ui";

type Card = {
  kind: "init" | "sub";
  id: string;
  parentId: string | null;
  key: string;
  name: string;
  status: string;
  priority: Priority;
  assignee: string;
};

// Initiatives and sub-initiatives both appear as cards.
function cardsOf(store: Store): Card[] {
  const out: Card[] = [];
  for (const i of store.initiatives) {
    out.push({
      kind: "init",
      id: i.id,
      parentId: null,
      key: i.key,
      name: i.name,
      status: i.status,
      priority: i.priority,
      assignee: i.assignee,
    });
    for (const s of i.subs) {
      out.push({
        kind: "sub",
        id: s.id,
        parentId: i.id,
        key: s.key,
        name: s.name,
        status: s.status,
        priority: s.priority,
        assignee: s.assignee,
      });
    }
  }
  return out;
}

export default function KanbanPage() {
  const { store, setStore } = useInitiativeStore();
  const [overCol, setOverCol] = useState<string | null>(null);
  const [newCol, setNewCol] = useState("");
  const [colMsg, setColMsg] = useState("");

  const cards = cardsOf(store);

  function moveCard(card: Card, status: string) {
    if (card.status === status) return;
    setStore((s) =>
      card.kind === "init"
        ? updateInit(s, card.id, { status })
        : updateSub(s, card.parentId ?? "", card.id, { status })
    );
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
    if (store.columns.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setColMsg("That column already exists.");
      return;
    }
    if (store.columns.length >= MAX_COLUMNS) {
      setColMsg(`Up to ${MAX_COLUMNS} columns.`);
      return;
    }
    setStore((s) => addColumn(s, name));
    setNewCol("");
    setColMsg("");
  }

  function onRemoveColumn(name: string) {
    const count = cards.filter((c) => c.status === name).length;
    const msg =
      count > 0
        ? `Remove "${name}"? Its ${count} item(s) will move to "${store.columns[0]}".`
        : `Remove "${name}"?`;
    if (!window.confirm(msg)) return;
    setStore((s) => removeColumn(s, name));
  }

  return (
    <>
      <h1 className="page-title">Kanban</h1>
      <p className="board-meta">
        {store.columns.length} of {MAX_COLUMNS} columns · drag cards between columns
      </p>

      <div className="board">
        {store.columns.map((col) => {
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
                      <span className="card-kind">
                        {c.kind === "init" ? "Initiative" : "Sub-initiative"}
                      </span>
                    </div>
                    <div className="card-title">{c.name}</div>
                    <div className="card-foot">
                      <span className="row-meta">{c.priority}</span>
                      <span className="row-meta">{c.assignee || "Unassigned"}</span>
                      <StatusSelect
                        value={c.status}
                        options={store.columns}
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

        {store.columns.length < MAX_COLUMNS && (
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
