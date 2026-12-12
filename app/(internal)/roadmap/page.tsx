"use client";

import { useMemo, useState } from "react";
import { Initiative, quarterLabel, statusClass, useBoard } from "@/lib/board";
import { StatusSelect } from "@/components/initiatives-ui";

export default function RoadmapPage() {
  const board = useBoard();
  const [year, setYear] = useState(new Date().getFullYear());
  const [title, setTitle] = useState("");
  const [planQuarter, setPlanQuarter] = useState("");
  const [overCol, setOverCol] = useState<string | null>(null);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, []);

  const quarters = [1, 2, 3, 4].map((q) => `${year}-Q${q}`);
  const columns = [...quarters, ""];

  function itemsIn(col: string): Initiative[] {
    return board.initiatives.filter((i) => i.quarter === col);
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    await board.createInitiative(t, planQuarter);
    setTitle("");
  }

  function onDrop(e: React.DragEvent, col: string) {
    e.preventDefault();
    setOverCol(null);
    const id = e.dataTransfer.getData("text/plain");
    const item = board.initiatives.find((i) => i.id === id);
    if (item && item.quarter !== col) board.updateInitiative(item.id, { quarter: col });
  }

  return (
    <>
      <h1 className="page-title">Roadmap</h1>

      <div className="roadmap-bar">
        <div className="years">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className={y === year ? "chip active" : "chip"}
              onClick={() => setYear(y)}
            >
              {y}
            </button>
          ))}
        </div>

        <form onSubmit={addItem} className="add-row roadmap-add">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Log an initiative"
            aria-label="New initiative title"
          />
          <select
            value={planQuarter}
            onChange={(e) => setPlanQuarter(e.target.value)}
            aria-label="Plan for quarter"
          >
            <option value="">Unscheduled</option>
            {quarters.map((q) => (
              <option key={q} value={q}>
                {quarterLabel(q)}
              </option>
            ))}
          </select>
          <button type="submit">Add</button>
        </form>
      </div>

      {board.error && <p className="error">{board.error}</p>}

      <div className="board">
        {columns.map((col) => {
          const items = itemsIn(col);
          return (
            <section
              key={col || "unscheduled"}
              aria-label={col ? quarterLabel(col) : "Unscheduled"}
              className={overCol === col ? "column drop" : "column"}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col);
              }}
              onDragLeave={() => setOverCol(null)}
              onDrop={(e) => onDrop(e, col)}
            >
              <header className="column-head">
                <span className="column-name">{col ? quarterLabel(col) : "Unscheduled"}</span>
                <span className="count">{items.length}</span>
              </header>
              <ul className="cards">
                {items.map((i) => (
                  <li
                    key={i.id}
                    className="card"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", i.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                  >
                    <div className="card-line">
                      <span className="key">{i.key}</span>
                      {i.is_public && <span className="card-kind">Public</span>}
                    </div>
                    <div className="card-title">{i.title}</div>
                    <div className="card-foot">
                      <span className="row-meta">{i.priority}</span>
                      <span className="row-meta">{i.assignee || "Unassigned"}</span>
                      <StatusSelect
                        value={i.status}
                        options={board.columns}
                        label={`Status for ${i.key}`}
                        onChange={(st) => board.updateInitiative(i.id, { status: st })}
                      />
                    </div>
                  </li>
                ))}
                {items.length === 0 && <li className="empty-col">Drop initiatives here</li>}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="muted-line">
        Drag an initiative to a quarter to plan it. Statuses: {board.columns.map((c) => (
          <span key={c} className={`pill pill-${statusClass(c)} inline-pill`}>{c}</span>
        ))}
      </p>
    </>
  );
}
