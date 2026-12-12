"use client";

import { useMemo, useState } from "react";
import { WorkItem, byKey, quarterLabel, useWork } from "@/lib/board";
import { StatusSelect } from "@/components/ui";

export default function RoadmapPage() {
  const work = useWork();
  const [year, setYear] = useState(new Date().getFullYear());
  const [title, setTitle] = useState("");
  const [planQuarter, setPlanQuarter] = useState("");
  const [overCol, setOverCol] = useState<string | null>(null);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, []);

  const epics = useMemo(() => work.items.filter((i) => i.type === "epic").sort(byKey), [work.items]);

  const quarters = [1, 2, 3, 4].map((q) => `${year}-Q${q}`);
  const columns = [...quarters, ""];

  function epicsIn(col: string): WorkItem[] {
    return epics.filter((e) => e.quarter === col);
  }

  function progress(epic: WorkItem) {
    const issues = work.items.filter((i) => i.parent_id === epic.id && i.type === "issue");
    const done = issues.filter((i) => i.status === "Done").length;
    return { done, total: issues.length };
  }

  async function addEpic(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    await work.create("epic", t, null, planQuarter);
    setTitle("");
  }

  function onDrop(e: React.DragEvent, col: string) {
    e.preventDefault();
    setOverCol(null);
    const id = e.dataTransfer.getData("text/plain");
    const epic = epics.find((x) => x.id === id);
    if (epic && epic.quarter !== col) work.update(epic.id, { quarter: col });
  }

  return (
    <>
      <h1 className="page-title">Roadmap</h1>

      <div className="roadmap-bar">
        <div className="years">
          {years.map((y) => (
            <button key={y} type="button" className={y === year ? "chip active" : "chip"} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>

        <form onSubmit={addEpic} className="add-row roadmap-add">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New epic"
            aria-label="New epic title"
          />
          <select value={planQuarter} onChange={(e) => setPlanQuarter(e.target.value)} aria-label="Plan for quarter">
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

      {work.error && <p className="error">{work.error}</p>}

      <div className="board">
        {columns.map((col) => {
          const list = epicsIn(col);
          return (
            <section
              key={col || "unscheduled"}
              aria-label={quarterLabel(col)}
              className={overCol === col ? "column drop" : "column"}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col);
              }}
              onDragLeave={() => setOverCol(null)}
              onDrop={(e) => onDrop(e, col)}
            >
              <header className="column-head">
                <span className="column-name">{quarterLabel(col)}</span>
                <span className="count">{list.length}</span>
              </header>
              <ul className="cards">
                {list.map((e) => {
                  const p = progress(e);
                  return (
                    <li
                      key={e.id}
                      className="card"
                      draggable
                      onDragStart={(ev) => {
                        ev.dataTransfer.setData("text/plain", e.id);
                        ev.dataTransfer.effectAllowed = "move";
                      }}
                    >
                      <div className="card-line">
                        <span className="key">{e.key}</span>
                        {e.is_public && <span className="card-kind">Public</span>}
                      </div>
                      <div className="card-title">{e.title}</div>
                      <div className="progress small">
                        <div className="progress-bar" style={{ width: p.total ? `${(p.done / p.total) * 100}%` : "0%" }} />
                      </div>
                      <div className="card-foot">
                        <span className="row-meta">
                          {p.done}/{p.total} issues
                        </span>
                        <span className="row-meta">{e.priority}</span>
                        <StatusSelect
                          value={e.status}
                          options={work.columns}
                          label={`Status for ${e.key}`}
                          onChange={(st) => work.update(e.id, { status: st })}
                        />
                      </div>
                    </li>
                  );
                })}
                {list.length === 0 && <li className="empty-col">Drop epics here</li>}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="muted-line">
        Drag an epic to a quarter to plan it. Only epics appear here; issues and subtasks are on the Board.
      </p>
    </>
  );
}
