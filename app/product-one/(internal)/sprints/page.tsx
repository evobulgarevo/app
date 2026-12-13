"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  Sprint,
  WorkItem,
  isoDay,
  laneName,
  leafPoints,
  taskPoints,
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
  subCount?: number;
  subDone?: number;
  leaf: number; // what it adds to a sprint total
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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [folded, setFolded] = useState<Record<string, boolean>>({});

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
        leaf: r.points ?? 0,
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
          points: i.type === "issue" ? taskPoints(i, work.items) : i.points,
          leaf: leafPoints(i, work.items),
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
    return top.flatMap((r) => {
      if (r.kind !== "task") return [r];
      const subs = nestedUnder(r.id);
      return [{ ...r, subCount: subs.length, subDone: subs.filter((s) => s.done).length }, ...(expanded[r.id] ? subs : [])];
    });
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
  ];
  const targets = [...sections.filter((s) => !s.missing).map((s) => ({ id: s.lane as string | null, name: s.title })), { id: null, name: "Backlog" }];
  const backlogCount = all.filter((r) => !r.done && laneOf(r.sprintId) === BACKLOG && !(r.kind === "subtask" && r.item?.parent_id && laneOf(byId.get(r.item.parent_id)?.sprint_id ?? null) === BACKLOG)).length;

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
          <p className="subtle">Two-week sprints: what the team is doing now and next. Plan more from the backlog.</p>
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
            const laneRows = sec.missing ? [] : all.filter((r) => laneOf(r.sprintId) === sec.lane);
            const sum = (pred: (r: Row) => boolean) => laneRows.filter(pred).reduce((n, r) => n + r.leaf, 0);
            const isDone = (r: Row) => r.done;
            const isDoing = (r: Row) => !r.done && r.status !== "To do" && r.status !== "Submitted" && r.status !== "Under review" && r.status !== "Planned";
            const isTodo = (r: Row) => !isDone(r) && !isDoing(r);
            const isClosed = !!closed[sec.lane];
            const target = sec.lane === BACKLOG ? null : sec.lane;
            // Rows grouped by where the work stands. Subtasks stay under their task.
            const bucketOf = (r: Row) => (isDone(r) ? "done" : isDoing(r) ? "doing" : "todo");
            const grouped: Record<string, Row[]> = { doing: [], todo: [], done: [] };
            let lastTop = "todo";
            for (const r of rows) {
              if (!r.nested) lastTop = bucketOf(r);
              grouped[lastTop].push(r);
            }
            const buckets = (
              [
                ["doing", "In progress", "in-progress"],
                ["todo", "To do", "to-do"],
                ["done", "Done", "done"],
              ] as const
            ).map(([id, title, cls]) => {
              const list = grouped[id];
              const key = `${sec.lane}:${id}`;
              return {
                id,
                title,
                cls,
                rows: list,
                count: list.filter((r) => !r.nested).length,
                points: list.filter((r) => !r.nested).reduce((n, r) => n + (r.points ?? 0), 0),
                open: key in folded ? !folded[key] : id !== "done",
              };
            });
            const daysLeft = sec.sprint ? Math.ceil((new Date(sec.sprint.ends_on).getTime() - new Date(today).getTime()) / 86400000) + 1 : 0;
            const when = !sec.sprint
              ? ""
              : sec.sprint.starts_on > today
                ? `starts ${new Date(sec.sprint.starts_on + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
            const renderRow = (r: Row) => (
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
                            <span
                              className={`origin-dot ${r.kind === "client" ? "is-client" : "is-internal"}`}
                              title={`${r.kind === "client" ? "Client" : "Internal"} request · ${r.status}`}
                            />
                          )}
                        </span>
                        <span className="key bl-key">{r.key}</span>
                        <span className="bl-main">
                          {r.kind === "subtask" && !r.nested && (
                            <span className="sub-of" title={r.contextTitle}>
                              Subtask of {r.context}
                            </span>
                          )}
                          {r.item ? (
                            <button type="button" className="bl-title-btn" onClick={() => setOpenId(openId === r.id ? null : r.id)}>
                              {r.title}
                            </button>
                          ) : (
                            <Link href={`/product-one/requests?id=${r.id}`} className="bl-title-btn">
                              {r.title}
                            </Link>
                          )}
                          {!!r.subCount && (
                            <button
                              type="button"
                              className="bl-subs"
                              aria-expanded={!!expanded[r.id]}
                              title={expanded[r.id] ? "Hide subtasks" : "Show subtasks"}
                              onClick={() => setExpanded({ ...expanded, [r.id]: !expanded[r.id] })}
                            >
                              <span className={`chev ${expanded[r.id] ? "open" : ""}`} aria-hidden="true">
                                ›
                              </span>
                              {r.subDone}/{r.subCount}
                            </button>
                          )}
                          {note(r) && <span className="bl-note">{note(r)}</span>}
                        </span>
                        <span className="bl-meta">
                          <span className="sp-ini">
                            {r.kind === "task" && r.context && (
                              <span className="epic-chip" title={r.contextTitle}>
                                {r.context}
                              </span>
                            )}
                            {(r.kind === "client" || r.kind === "internal") && <span className="sp-src">{r.kind === "client" ? "Client" : "Team"}</span>}
                          </span>
                          <span className="sp-pts">
                            <Points value={r.points} />
                          </span>
                          {r.assignee ? (
                            <span className="avatar avatar-small" title={r.assignee}>
                              {r.assignee.slice(0, 1).toUpperCase()}
                            </span>
                          ) : (
                            <span className="avatar-gap" aria-hidden="true" />
                          )}
                          <select
                            className="bl-move"
                            value=""
                            aria-label={`Move ${r.key}`}
                            title="Move to another sprint"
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
);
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
                    <span className="bl-head-text">
                      <span className="bl-title">{sec.title}</span>
                      {sec.sprint && (
                        <span className="bl-dates">
                          {sec.sprint.name} · {sprintRange(sec.sprint)} · {when}
                        </span>
                      )}
                    </span>
                  </button>
                  {!sec.missing && sum(() => true) > 0 && (
                    <span className="bl-progress" title={`${sum(isTodo)} to do · ${sum(isDoing)} in progress · ${sum(isDone)} done`}>
                      {sec.lane !== BACKLOG && (
                        <span className="bar bar-thin bl-bar">
                          <span style={{ width: `${Math.round((sum(isDone) / sum(() => true)) * 100)}%` }} />
                        </span>
                      )}
                      <span>
                        {sec.lane === BACKLOG ? `${sum(() => true)} points` : `${sum(isDone)} of ${sum(() => true)} points done`}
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
                  <div className="sp-body">
                    {rows.length > 0 && (
                      <div className="sp-cols" aria-hidden="true">
                        <span className="sp-col-item">Work item</span>
                        <span className="sp-ini">Initiative</span>
                        <span className="sp-pts">Points</span>
                        <span className="sp-who">Owner</span>
                        <span className="sp-move-gap" />
                      </div>
                    )}
                    {buckets.map((b) =>
                      b.rows.length === 0 ? null : (
                        <div key={b.id} className={`sp-group sp-${b.id}`}>
                          <button
                            type="button"
                            className="sp-group-head"
                            aria-expanded={b.open}
                            onClick={() => setFolded({ ...folded, [`${sec.lane}:${b.id}`]: b.open })}
                          >
                            <span className={`chev ${b.open ? "open" : ""}`} aria-hidden="true">
                              ›
                            </span>
                            <span className={`dot status-${b.cls}`} aria-hidden="true" />
                            <span className="sp-group-title">{b.title}</span>
                            <span className="count">{b.count}</span>
                            <span className="spacer" />
                            {b.points > 0 && <span className="sp-group-pts">{b.points} pts</span>}
                          </button>
                          {b.open && <ul className="bl-rows">{b.rows.map(renderRow)}</ul>}
                        </div>
                      ),
                    )}
                    {rows.length === 0 && <p className="bl-hint">Drag tasks or requests here, or plan them from the backlog.</p>}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {view === "plan" && (
        <Link href="/product-one/backlog" className="bl-backlog-link">
          <span className="bl-head-text">
            <span className="bl-title">Backlog</span>
            <span className="bl-dates">{backlogCount} items not planned yet</span>
          </span>
          <span className="bl-open">Open backlog →</span>
        </Link>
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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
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
