"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { initiativePoints, WorkItem, byKey, quarterLabel, quarterOptions, statusClass, useWork } from "@/lib/board";
import { QuickAdd } from "@/components/ui";

function currentQuarter() {
  const d = new Date();
  return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
}

// This quarter and the next.
function nextQuarters(n: number) {
  const d = new Date();
  let y = d.getFullYear();
  let q = Math.floor(d.getMonth() / 3) + 1;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${y}-Q${q}`);
    q += 1;
    if (q > 4) {
      q = 1;
      y += 1;
    }
  }
  return out;
}

// Roadmap: this quarter and the next. Drag a card to another quarter, or use its menu.
// Anything unscheduled or further out waits in Later.
export default function RoadmapPage() {
  const work = useWork();
  const [over, setOver] = useState<string | null>(null);
  const window4 = useMemo(() => nextQuarters(2), []);
  const now = currentQuarter();
  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);
  const columns = [...window4, ""];
  const inColumn = (col: string) => (col ? initiatives.filter((i) => i.quarter === col) : initiatives.filter((i) => !window4.includes(i.quarter)));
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
          <p className="subtle">This quarter and the next. Drag an initiative to plan it; anything further out waits in Later. Clients see the quarter of initiatives you share.</p>
        </div>
      </header>

      {work.error && <p className="error">{work.error}</p>}

      <div className="roadmap">
        {columns.map((col) => {
          const list = inColumn(col);
          return (
            <section
              key={col || "later"}
              aria-label={col ? quarterLabel(col) : "Later"}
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
                  <h2>{col ? quarterLabel(col) : "Later"}</h2>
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
                        <span className="key">{item.key}</span> {item.title}
                      </Link>
                      {col === "" && item.quarter && <span className="pcard-context">Planned for {quarterLabel(item.quarter)}</span>}
                      <span className="bar bar-thin">
                        <span style={{ width: `${p.pct}%` }} />
                      </span>
                      <div className="pcard-foot">
                        <span className="pcard-context">
                          {p.done}/{p.total} tasks
                          {initiativePoints(item.id, work.items).total ? ` · ${initiativePoints(item.id, work.items).total} pts` : ""}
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
