"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WorkItem, byKey, quarterLabel, quarterOptions, statusClass, useWork } from "@/lib/board";
import { QuickAdd } from "@/components/ui";

function currentQuarter() {
  const d = new Date();
  return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
}

// Roadmap: initiatives by quarter. Drag a card to another quarter, or use its menu.
export default function RoadmapPage() {
  const work = useWork();
  const [year, setYear] = useState(new Date().getFullYear());
  const [over, setOver] = useState<string | null>(null);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y, y + 1];
  }, []);
  const now = currentQuarter();
  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);
  const columns = [...[1, 2, 3, 4].map((q) => `${year}-Q${q}`), ""];
  const allQuarters = quarterOptions();

  function progress(item: WorkItem) {
    const tasks = work.items.filter((i) => i.parent_id === item.id && i.type === "issue");
    const done = tasks.filter((i) => i.status === "Done").length;
    return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }

  return (
    <div className="page page-wide">
      <header className="page-header page-header-row">
        <div>
          <h1>Roadmap</h1>
          <p className="subtle">Initiatives by quarter. Clients see the quarter for initiatives you share.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="Year">
          {years.map((y) => (
            <button key={y} type="button" role="tab" aria-selected={y === year} className={y === year ? "tab active" : "tab"} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      </header>

      {work.error && <p className="error">{work.error}</p>}

      <div className="roadmap">
        {columns.map((col) => {
          const list = initiatives.filter((i) => i.quarter === col);
          return (
            <section
              key={col || "later"}
              aria-label={col ? quarterLabel(col) : "Unscheduled"}
              className={`lane ${over === col ? "drop" : ""} ${col === now ? "lane-now" : ""} ${col === "" ? "lane-backlog" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(col);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const item = initiatives.find((x) => x.id === e.dataTransfer.getData("text/plain"));
                if (item && item.quarter !== col) work.update(item.id, { quarter: col });
              }}
            >
              <header className="lane-head">
                <div className="lane-title">
                  <h2>{col ? col.split("-")[1] : "Unscheduled"}</h2>
                  {col === now && <span className="now">Now</span>}
                  <span className="count">{list.length}</span>
                </div>
              </header>
              <ul className="lane-cards">
                {list.map((item) => {
                  const p = progress(item);
                  return (
                    <li
                      key={item.id}
                      className={`pcard ${item.status === "Done" ? "is-done" : ""}`}
                      draggable
                      onDragStart={(ev) => {
                        ev.dataTransfer.setData("text/plain", item.id);
                        ev.dataTransfer.effectAllowed = "move";
                      }}
                    >
                      <div className="pcard-top">
                        <span className={`dot status-${statusClass(item.status)}`} title={item.status} />
                        {item.is_public && <span className="text-client">Shared</span>}
                      </div>
                      <Link href={`/work?item=${item.id}`} className="pcard-title pcard-link">
                        {item.title}
                      </Link>
                      <span className="bar bar-thin">
                        <span style={{ width: `${p.pct}%` }} />
                      </span>
                      <div className="pcard-foot">
                        <span className="pcard-context">
                          {p.done}/{p.total} tasks
                        </span>
                        <select
                          className="mini-select"
                          value={item.quarter}
                          onChange={(e) => work.update(item.id, { quarter: e.target.value })}
                          aria-label={`Quarter for ${item.title}`}
                        >
                          <option value="">Unscheduled</option>
                          {allQuarters.map((q) => (
                            <option key={q} value={q}>
                              {quarterLabel(q)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <QuickAdd
                placeholder="Add initiative"
                label={`New initiative for ${col ? quarterLabel(col) : "later"}`}
                className="quick-add-small"
                onAdd={(t) => work.create("initiative", t, null, col)}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
