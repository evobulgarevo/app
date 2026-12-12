"use client";

import { useMemo, useState } from "react";
import { WorkItem, byKey, quarterLabel, quarterOptions, useWork } from "@/lib/board";
import { StatusSelect } from "@/components/ui";

// Roadmap: initiatives planned by quarter. Drag a card to a quarter, or use its Quarter menu.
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

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);

  const quarters = [1, 2, 3, 4].map((q) => `${year}-Q${q}`);
  const columns = [...quarters, ""];
  const allQuarters = quarterOptions();

  function progress(item: WorkItem) {
    const issues = work.items.filter((i) => i.parent_id === item.id && i.type === "issue");
    return { done: issues.filter((i) => i.status === "Done").length, total: issues.length };
  }

  async function addInitiative(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    await work.create("initiative", t, null, planQuarter);
    setTitle("");
  }

  function onDrop(e: React.DragEvent, col: string) {
    e.preventDefault();
    setOverCol(null);
    const id = e.dataTransfer.getData("text/plain");
    const item = initiatives.find((x) => x.id === id);
    if (item && item.quarter !== col) work.update(item.id, { quarter: col });
  }

  return (
    <>
      <h1 className="page-title">Roadmap</h1>

      <div className="roadmap-bar">
        <div className="years" role="tablist" aria-label="Year">
          {years.map((y) => (
            <button key={y} type="button" className={y === year ? "chip active" : "chip"} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>

        <form onSubmit={addInitiative} className="add-row roadmap-add">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New initiative" aria-label="New initiative title" />
          <select value={planQuarter} onChange={(e) => setPlanQuarter(e.target.value)} aria-label="Plan for quarter">
            <option value="">Unscheduled</option>
            {allQuarters.map((q) => (
              <option key={q} value={q}>
                {quarterLabel(q)}
              </option>
            ))}
          </select>
          <button type="submit">Add</button>
        </form>
      </div>

      {work.error && <p className="error">{work.error}</p>}

      <div className="roadmap">
        {columns.map((col) => {
          const list = initiatives.filter((i) => i.quarter === col);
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
                {list.map((item) => {
                  const p = progress(item);
                  return (
                    <li
                      key={item.id}
                      className="card"
                      draggable
                      onDragStart={(ev) => {
                        ev.dataTransfer.setData("text/plain", item.id);
                        ev.dataTransfer.effectAllowed = "move";
                      }}
                    >
                      <div className="card-line">
                        <span className="key">{item.key}</span>
                        {item.is_public && <span className="card-kind">Visible to requesters</span>}
                      </div>
                      <div className="card-title">{item.title}</div>
                      <div className="progress small">
                        <div className="progress-bar" style={{ width: p.total ? `${(p.done / p.total) * 100}%` : "0%" }} />
                      </div>
                      <div className="card-foot">
                        <span className="row-meta">
                          {p.done}/{p.total} issues
                        </span>
                        <StatusSelect value={item.status} options={work.columns} label={`Status for ${item.key}`} onChange={(st) => work.update(item.id, { status: st })} />
                      </div>
                      <label className="card-quarter">
                        <span className="field-label">Quarter</span>
                        <select value={item.quarter} onChange={(e) => work.update(item.id, { quarter: e.target.value })} aria-label={`Quarter for ${item.key}`}>
                          <option value="">Unscheduled</option>
                          {allQuarters.map((q) => (
                            <option key={q} value={q}>
                              {quarterLabel(q)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </li>
                  );
                })}
                {list.length === 0 && <li className="empty-col">Drop initiatives here</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
