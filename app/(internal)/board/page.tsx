"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_COLUMNS, MAX_COLUMNS, TYPE_LABEL, WorkItem, byKey, currentSprint, sprintLabel, useSprints, useWork } from "@/lib/board";
import { StatusSelect } from "@/components/ui";

export default function BoardPage() {
  const work = useWork();
  const sprintsApi = useSprints();
  const { columns } = work;

  // "current" follows today's sprint; "backlog" is work with no sprint; "all" is everything.
  const [sprint, setSprint] = useState<string>("current");
  const [initiativeFilter, setInitiativeFilter] = useState("all");
  const [overCol, setOverCol] = useState<string | null>(null);
  const [newCol, setNewCol] = useState("");
  const [colMsg, setColMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const now = currentSprint(sprintsApi.sprints);
  const chosen = sprintsApi.sprints.find((s) => s.id === sprint);

  // If there is no sprint running today, show all work instead of an empty board.
  useEffect(() => {
    if (sprint === "current" && sprintsApi.loaded && !now) setSprint("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprintsApi.loaded, now?.id]);

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);

  const cards = useMemo(() => {
    const byId = new Map(work.items.map((i) => [i.id, i]));
    return work.items
      .filter((i) => i.type !== "initiative")
      .filter((i) => {
        const sprintId = sprint === "current" ? now?.id ?? null : sprint;
        if (sprint === "all") return true;
        if (sprint === "backlog") return !i.sprint_id;
        return i.sprint_id === sprintId;
      })
      .filter((i) => {
        if (initiativeFilter === "all") return true;
        if (i.type === "issue") return i.parent_id === initiativeFilter;
        const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
        return parent?.parent_id === initiativeFilter;
      });
  }, [work.items, sprint, now?.id, initiativeFilter]);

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
    if (columns.some((c) => c.toLowerCase() === name.toLowerCase())) return setColMsg("That column already exists.");
    if (columns.length >= MAX_COLUMNS) return setColMsg(`Up to ${MAX_COLUMNS} columns.`);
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

  async function newSprint() {
    setBusy(true);
    const id = await sprintsApi.create();
    if (id) setSprint(id);
    setBusy(false);
  }

  async function removeSprint() {
    if (!chosen) return;
    if (!window.confirm(`Remove ${chosen.name}? Its items go back to the backlog.`)) return;
    await sprintsApi.remove(chosen.id);
    setSprint("current");
  }

  const sprintTitle =
    sprint === "current"
      ? now
        ? sprintLabel(now)
        : "No sprint running today"
      : sprint === "backlog"
        ? "Backlog"
        : sprint === "all"
          ? "All work"
          : chosen
            ? sprintLabel(chosen)
            : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Board</h1>
          <p className="board-meta">{sprintTitle}</p>
        </div>
        <button type="button" className="primary" onClick={newSprint} disabled={busy}>
          + New sprint
        </button>
      </div>

      <div className="board-bar">
        <select value={sprint} onChange={(e) => setSprint(e.target.value)} aria-label="Sprint">
          <option value="current" disabled={!now}>
            Current sprint
          </option>
          <option value="backlog">Backlog</option>
          <option value="all">All work</option>
          {sprintsApi.sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {sprintLabel(s)}
            </option>
          ))}
        </select>
        <select value={initiativeFilter} onChange={(e) => setInitiativeFilter(e.target.value)} aria-label="Filter by initiative">
          <option value="all">All initiatives</option>
          {initiatives.map((e) => (
            <option key={e.id} value={e.id}>
              {e.key} {e.title}
            </option>
          ))}
        </select>
        {chosen && (
          <button type="button" className="link" onClick={removeSprint}>
            Remove this sprint
          </button>
        )}
        <span className="board-meta">
          {columns.length} of {MAX_COLUMNS} columns · drag cards between columns
        </span>
      </div>

      {(work.error || sprintsApi.error) && <p className="error">{work.error || sprintsApi.error}</p>}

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
                  <button type="button" className="ghost" aria-label={`Remove ${col} column`} title="Remove column" onClick={() => onRemoveColumn(col)}>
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
                      <StatusSelect value={c.status} options={columns} label={`Status for ${c.key}`} onChange={(st) => move(c, st)} />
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
            <input value={newCol} maxLength={24} placeholder="New column, e.g. QA" aria-label="New column name" onChange={(e) => setNewCol(e.target.value)} />
            <button type="submit">Add column</button>
            {colMsg && <p className="muted-line">{colMsg}</p>}
          </form>
        )}
      </div>

    </>
  );
}
