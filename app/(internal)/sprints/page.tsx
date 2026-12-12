"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  Sprint,
  WorkItem,
  isCurrent,
  isoDay,
  laneName,
  nextSprint,
  sprintRange,
  statusClass,
  upcomingSprints,
  useRequests,
  useSprints,
  useWork,
} from "@/lib/board";
import { Points, StatusToggle } from "@/components/ui";
import { TaskDrawer } from "@/components/TaskPanel";

type Kind = "task" | "subtask" | "client" | "internal";

type Row = {
  id: string;
  key: string;
  title: string;
  kind: Kind;
  status: string;
  sprintId: string | null;
  points: number | null;
  assignee: string;
  context: string; // initiative for tasks, parent task for subtasks, sender for requests
  contextTitle: string;
  done: boolean;
  nested: boolean; // a subtask shown under its task
  item?: WorkItem;
};

const KIND_LABEL: Record<Kind, string> = {
  task: "Task",
  subtask: "Subtask",
  client: "Client",
  internal: "Internal",
};

const BACKLOG = "backlog";

// Sprints: a vertical list like a Jira backlog. This sprint, next sprint,
// then the backlog. Drag rows between sections or use Move.
export default function SprintsPage() {
  const work = useWork();
  const reqs = useRequests();
  const sprintsApi = useSprints();
  const [view, setView] = useState<"plan" | "board">("plan");
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [over, setOver] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "board") setView("board");
  }, []);

  const upcoming = upcomingSprints(sprintsApi.sprints);
  const [first, second] = upcoming;
  const upcomingIds = new Set(upcoming.map((s) => s.id));
  const byId = new Map(work.items.map((i) => [i.id, i]));
  const sprintById = new Map(sprintsApi.sprints.map((s) => [s.id, s]));
  const today = isoDay(new Date());

  const laneOf = (sprintId: string | null) => (sprintId && upcomingIds.has(sprintId) ? sprintId : BACKLOG);

  // Everything that can be planned, as flat rows.
  const all: Row[] = [
    ...reqs.rows
      .filter((r) => r.status !== "Declined")
      .map((r) => ({
        id: r.id,
        key: r.key,
        title: r.title,
        kind: (r.origin === "client" ? "client" : "internal") as Kind,
        status: r.status,
        sprintId: r.sprint_id,
        points: r.points,
        assignee: "",
        context: "",
        contextTitle: r.origin === "client" ? `From a client${r.profiles?.name ? `: ${r.profiles.name}` : ""}` : "From the team",
        done: r.status === "Done",
        nested: false,
      })),
    ...work.items
      .filter((i) => i.type === "issue" || i.type === "subtask")
      .map((i) => {
        const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
        return {
          id: i.id,
          key: i.key,
          title: i.title,
          kind: (i.type === "issue" ? "task" : "subtask") as Kind,
          status: i.status,
          sprintId: i.sprint_id,
          points: i.points,
          assignee: i.assignee,
          context: parent?.key ?? "",
          contextTitle: parent ? `${i.type === "issue" ? "Initiative" : "Subtask of"} ${parent.key} ${parent.title}` : "",
          done: i.status === "Done",
          nested: false,
          item: i,
        };
      }),
  ];

  // Rows for one section: requests, then tasks with their subtasks under them.
  // Finished work sinks to the bottom. The backlog hides finished work.
  function rowsFor(lane: string): Row[] {
    const here = all.filter((r) => laneOf(r.sprintId) === lane && !(lane === BACKLOG && r.done));
    const ids = new Set(here.map((r) => r.id));
    const nestedUnder = (taskId: string) =>
      here.filter((r) => r.kind === "subtask" && r.item?.parent_id === taskId).sort(byKeyNum).map((r) => ({ ...r, nested: true }));
    const top = here
      .filter((r) => !(r.kind === "subtask" && r.item?.parent_id && ids.has(r.item.parent_id)))
      .sort((a, b) => {
        const ra = a.kind === "client" || a.kind === "internal" ? 0 : 1;
        const rb = b.kind === "client" || b.kind === "internal" ? 0 : 1;
        return Number(a.done) - Number(b.done) || ra - rb || a.context.localeCompare(b.context, undefined, { numeric: true }) || byKeyNum(a, b);
      });
    return top.flatMap((r) => (r.kind === "task" ? [r, ...nestedUnder(r.id)] : [r]));
  }

  function move(id: string, sprintId: string | null) {
    const r = all.find((x) => x.id === id);
    if (!r || r.sprintId === sprintId) return;
    if (r.item) {
      // A task takes along the subtasks planned with it; others stay where they are.
      if (r.kind === "task") {
        for (const s of work.items) if (s.parent_id === r.id && s.sprint_id === r.sprintId && s.status !== "Done") work.update(s.id, { sprint_id: sprintId });
      }
      work.update(r.id, { sprint_id: sprintId });
    } else {
      const planned = sprintId && (r.status === "Submitted" || r.status === "Under review");
      reqs.update(r.id, { sprint_id: sprintId, status: planned ? "Planned" : r.status });
    }
  }

  async function createSprint() {
    setBusy(true);
    await sprintsApi.create();
    setBusy(false);
  }

  const sections: { lane: string; sprint: Sprint | undefined; title: string; missing: boolean }[] = [
    { lane: first?.id ?? "a", sprint: first, title: first ? laneName(first, 0, first) : "This sprint", missing: !first },
    { lane: second?.id ?? "b", sprint: second, title: second ? laneName(second, 1, first) : "Next sprint", missing: !second },
    { lane: BACKLOG, sprint: undefined, title: "Backlog", missing: false },
  ];
  const targets = sections.filter((s) => !s.missing).map((s) => ({ id: s.lane === BACKLOG ? null : s.lane, name: s.title }));

  const note = (r: Row) => {
    if (!r.sprintId || upcomingIds.has(r.sprintId)) return "";
    const s = sprintById.get(r.sprintId);
    if (!s) return "";
    return s.starts_on > today ? `Planned for ${s.name}` : `Left over from ${s.name}`;
  };

  return (
    <div className="page">
      <header className="page-header page-header-row">
        <div>
          <h1>Sprints</h1>
          <p className="subtle">Two-week sprints. Plan this one and the next; everything else waits in the backlog.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="View">
          <button type="button" role="tab" aria-selected={view === "plan"} className={view === "plan" ? "tab active" : "tab"} onClick={() => setView("plan")}>
            Plan
          </button>
          <button type="button" role="tab" aria-selected={view === "board"} className={view === "board" ? "tab active" : "tab"} onClick={() => setView("board")}>
            Board
          </button>
        </div>
      </header>

      {(work.error || reqs.error || sprintsApi.error) && <p className="error">{work.error || reqs.error || sprintsApi.error}</p>}

      {view === "plan" && (
        <div className="backlog" data-drawer-keep>
          {sections.map((sec, si) => {
            const rows = sec.missing ? [] : rowsFor(sec.lane);
            const sum = (pred: (r: Row) => boolean) => rows.filter(pred).reduce((n, r) => n + (r.points ?? 0), 0);
            const isDone = (r: Row) => r.done;
            const isDoing = (r: Row) => !r.done && r.status !== "To do" && r.status !== "Submitted" && r.status !== "Under review" && r.status !== "Planned";
            const isTodo = (r: Row) => !isDone(r) && !isDoing(r);
            const isClosed = !!closed[sec.lane];
            const target = sec.lane === BACKLOG ? null : sec.lane;
            return (
              <section
                key={sec.lane}
                className={`bl-section ${over === sec.lane ? "drop" : ""} ${sec.lane === BACKLOG ? "bl-backlog" : ""}`}
                aria-label={sec.title}
                onDragOver={(e) => {
                  if (sec.missing) return;
                  e.preventDefault();
                  setOver(sec.lane);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(null);
                  if (!sec.missing) move(e.dataTransfer.getData("text/plain"), target);
                }}
              >
                <header className="bl-head">
                  <button
                    type="button"
                    className="bl-toggle"
                    aria-expanded={!isClosed}
                    onClick={() => setClosed({ ...closed, [sec.lane]: !isClosed })}
                  >
                    <span className={`chev ${isClosed ? "" : "open"}`} aria-hidden="true">
                      ›
                    </span>
                    <span className="bl-title">{sec.title}</span>
                    {sec.sprint && (
                      <span className="bl-dates">
                        {sec.sprint.name} · {sprintRange(sec.sprint)}
                      </span>
                    )}
                    {sec.sprint && isCurrent(sec.sprint) && <span className="now">Now</span>}
                    {!sec.missing && <span className="bl-count">{rows.length} items</span>}
                  </button>
                  {!sec.missing && (
                    <span className="bl-points" aria-label="Story points by status">
                      <span className="bp bp-todo" title="To do points">
                        {sum(isTodo)}
                      </span>
                      <span className="bp bp-doing" title="In progress points">
                        {sum(isDoing)}
                      </span>
                      <span className="bp bp-done" title="Done points">
                        {sum(isDone)}
                      </span>
                    </span>
                  )}
                </header>

                {sec.missing && (
                  <div className="bl-empty">
                    <span>No sprint here yet.</span>
                    {(si === 0 || first) && (
                      <button type="button" className="btn btn-small" onClick={createSprint} disabled={busy}>
                        Create {nextSprint(sprintsApi.sprints).name}
                      </button>
                    )}
                  </div>
                )}

                {!sec.missing && !isClosed && (
                  <ul className="bl-rows">
                    {rows.map((r) => (
                      <li
                        key={r.id}
                        className={`bl-row ${r.nested ? "nested" : ""} ${r.done ? "is-done" : ""} ${openId === r.id ? "selected" : ""}`}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", r.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                      >
                        <span className="bl-status">
                          {r.item ? (
                            <StatusToggle status={r.status} columns={work.columns} label={r.title} onChange={(s) => work.update(r.id, { status: s })} />
                          ) : (
                            <span className={`dot status-${statusClass(r.status)}`} title={r.status} />
                          )}
                        </span>
                        <span className={`kind kind-${r.kind}`}>{KIND_LABEL[r.kind]}</span>
                        <span className="key bl-key">{r.key}</span>
                        {r.item ? (
                          <button type="button" className="bl-title-btn" onClick={() => setOpenId(openId === r.id ? null : r.id)}>
                            {r.title}
                          </button>
                        ) : (
                          <Link href={`/requests?id=${r.id}`} className="bl-title-btn">
                            {r.title}
                          </Link>
                        )}
                        <span className="bl-meta">
                          {note(r) && <span className="bl-note">{note(r)}</span>}
                          {r.context && !r.nested && (
                            <span className="epic-chip" title={r.contextTitle}>
                              {r.context}
                            </span>
                          )}
                          <span className={`pill pill-small status-${statusClass(r.status)}`}>{r.status}</span>
                          <Points value={r.points} />
                          <span className={`avatar avatar-small ${r.assignee ? "" : "avatar-empty"}`} title={r.assignee || "Unassigned"}>
                            {r.assignee ? r.assignee.slice(0, 1).toUpperCase() : ""}
                          </span>
                          <select
                            className="bl-move"
                            value=""
                            aria-label={`Move ${r.key}`}
                            title="Move to…"
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v) move(r.id, v === BACKLOG ? null : v);
                            }}
                          >
                            <option value="">Move</option>
                            {targets
                              .filter((t) => (t.id ?? BACKLOG) !== laneOf(r.sprintId))
                              .map((t) => (
                                <option key={t.id ?? BACKLOG} value={t.id ?? BACKLOG}>
                                  {t.name}
                                </option>
                              ))}
                          </select>
                        </span>
                      </li>
                    ))}
                    {rows.length === 0 && <li className="bl-hint">{sec.lane === BACKLOG ? "Nothing waiting." : "Drag tasks or requests here, or use Move."}</li>}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {view === "board" && <SprintBoard work={work} sprints={upcoming} first={first} openId={openId} onOpen={(id) => setOpenId(openId === id ? null : id)} />}

      <TaskDrawer work={work} sprints={sprintsApi.sprints} itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function byKeyNum(a: { key: string }, b: { key: string }) {
  return a.key.localeCompare(b.key, undefined, { numeric: true });
}

// The board: one sprint's tasks in status columns.
function SprintBoard({
  work,
  sprints,
  first,
  openId,
  onOpen,
}: {
  work: ReturnType<typeof useWork>;
  sprints: Sprint[];
  first: Sprint | undefined;
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  const [sprintId, setSprintId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [newCol, setNewCol] = useState("");
  const { columns } = work;
  const active = sprintId ?? first?.id ?? null;

  const byId = new Map(work.items.map((i) => [i.id, i]));
  // Tasks, plus subtasks planned without their task.
  const cards = work.items.filter(
    (i) =>
      active !== null &&
      i.sprint_id === active &&
      (i.type === "issue" || (i.type === "subtask" && (!i.parent_id || byId.get(i.parent_id)?.sprint_id !== active))),
  );

  function addColumn(e: React.FormEvent) {
    e.preventDefault();
    const name = newCol.trim();
    if (!name || columns.length >= MAX_COLUMNS || columns.some((c) => c.toLowerCase() === name.toLowerCase())) return;
    const at = columns.indexOf("Done");
    const next = [...columns];
    if (at === -1) next.push(name);
    else next.splice(at, 0, name);
    work.saveColumns(next);
    setNewCol("");
  }

  function removeColumn(name: string) {
    const n = cards.filter((c) => c.status === name).length;
    if (!window.confirm(n ? `Remove "${name}"? Its ${n} item(s) move to "${columns[0]}".` : `Remove "${name}"?`)) return;
    for (const c of work.items) if (c.status === name) work.update(c.id, { status: columns[0] });
    work.saveColumns(columns.filter((c) => c !== name));
  }

  if (sprints.length === 0) {
    return <p className="empty">Create a sprint in Plan to use the board.</p>;
  }

  return (
    <>
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Sprint">
          {sprints.map((s, i) => (
            <button key={s.id} type="button" role="tab" aria-selected={active === s.id} className={active === s.id ? "tab active" : "tab"} onClick={() => setSprintId(s.id)}>
              {laneName(s, i, first)}
            </button>
          ))}
        </div>
        <details className="popover">
          <summary className="btn btn-ghost btn-small">Columns</summary>
          <div className="popover-body">
            <p className="subtle">
              {columns.length} of {MAX_COLUMNS} columns. New ones go before Done.
            </p>
            <ul className="list">
              {columns.map((c) => (
                <li key={c} className="row row-compact">
                  <span className="row-main">{c}</span>
                  {!DEFAULT_COLUMNS.includes(c) && (
                    <button type="button" className="icon-btn" aria-label={`Remove ${c}`} onClick={() => removeColumn(c)}>
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {columns.length < MAX_COLUMNS && (
              <form className="quick-add" onSubmit={addColumn}>
                <span className="quick-plus">+</span>
                <input value={newCol} maxLength={24} onChange={(e) => setNewCol(e.target.value)} placeholder="New column, e.g. Review" aria-label="New column name" />
              </form>
            )}
          </div>
        </details>
      </div>

      <div className="board" data-drawer-keep style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
        {columns.map((col) => {
          const list = cards.filter((c) => c.status === col);
          return (
            <section
              key={col}
              className={`column ${over === col ? "drop" : ""}`}
              aria-label={col}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(col);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                const it = byId.get(id);
                if (it && it.status !== col) work.update(id, { status: col });
              }}
            >
              <header className="column-head">
                <span className={`dot status-${statusClass(col)}`} />
                <span className="column-name">{col}</span>
                <span className="count">{list.length}</span>
              </header>
              <ul className="lane-cards">
                {list.map((c) => {
                  const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
                  return (
                    <li
                      key={c.id}
                      className={`pcard ${c.status === "Done" ? "is-done" : ""} ${openId === c.id ? "selected" : ""}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", c.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                    >
                      <div className="pcard-top">
                        <span className={`kind kind-${c.type === "issue" ? "task" : "subtask"}`}>{c.type === "issue" ? "Task" : "Subtask"}</span>
                        <StatusToggle status={c.status} columns={columns} label={c.title} onChange={(s) => work.update(c.id, { status: s })} />
                      </div>
                      <button type="button" className="pcard-title pcard-open" onClick={() => onOpen(c.id)}>
                        <span className="key">{c.key}</span> {c.title}
                      </button>
                      {parent && <div className="pcard-context">{parent.key} {parent.title}</div>}
                      {(() => {
                        const subs = work.items.filter((s) => s.parent_id === c.id);
                        return subs.length ? <div className="pcard-context">{subs.filter((s) => s.status === "Done").length}/{subs.length} subtasks</div> : null;
                      })()}
                      <div className="pcard-foot">
                        <span className="pcard-context">{c.assignee}</span>
                        <Points value={c.points} />
                      </div>
                    </li>
                  );
                })}
                {list.length === 0 && <li className="lane-hint">Drop here</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
