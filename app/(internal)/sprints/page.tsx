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
import { StatusToggle } from "@/components/ui";
import { TaskDrawer } from "@/components/TaskPanel";

type Card = {
  id: string;
  key: string;
  title: string;
  kind: "task" | "subtask" | "client" | "internal";
  status: string;
  sprintId: string | null;
  context: string;
  done: boolean;
  item?: WorkItem;
};

const KIND_LABEL: Record<Card["kind"], string> = {
  task: "Task",
  subtask: "Subtask",
  client: "Client request",
  internal: "Internal request",
};

// Sprints: plan the next two sprints, or run the current one as a board.
export default function SprintsPage() {
  const work = useWork();
  const reqs = useRequests();
  const sprintsApi = useSprints();
  const [view, setView] = useState<"plan" | "board">("plan");
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "board") setView("board");
  }, []);

  const upcoming = upcomingSprints(sprintsApi.sprints);
  const [first, second] = upcoming;
  const upcomingIds = new Set(upcoming.map((s) => s.id));
  const byId = new Map(work.items.map((i) => [i.id, i]));
  const sprintById = new Map(sprintsApi.sprints.map((s) => [s.id, s]));

  function initiativeOf(i: WorkItem): string {
    const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
    if (i.type === "issue") return parent ? `${parent.key} ${parent.title}` : "";
    const grand = parent?.parent_id ? byId.get(parent.parent_id) : undefined;
    return [grand ? `${grand.key} ${grand.title}` : "", parent?.key].filter(Boolean).join(" › ");
  }

  const cards: Card[] = [
    ...reqs.rows
      .filter((r) => r.status !== "Declined")
      .map((r) => ({
        id: r.id,
        key: r.key,
        title: r.title,
        kind: (r.origin === "client" ? "client" : "internal") as Card["kind"],
        status: r.status,
        sprintId: r.sprint_id,
        context: r.profiles?.name || "",
        done: r.status === "Done",
      })),
    // Tasks only: subtasks travel with their task and show as a count.
    ...work.items
      .filter((i) => i.type === "issue")
      .map((i) => {
        const subs = work.items.filter((s) => s.parent_id === i.id);
        const subDone = subs.filter((s) => s.status === "Done").length;
        return {
          id: i.id,
          key: i.key,
          title: i.title,
          kind: "task" as Card["kind"],
          status: i.status,
          sprintId: i.sprint_id,
          context: [initiativeOf(i), subs.length ? `${subDone}/${subs.length} subtasks` : ""].filter(Boolean).join(" · "),
          done: i.status === "Done",
          item: i,
        };
      }),
  ];

  // Open work first, then requests before tasks, grouped by initiative. Finished items sink.
  const order = (a: Card, b: Card) => {
    const ra = a.kind === "client" || a.kind === "internal" ? 0 : 1;
    const rb = b.kind === "client" || b.kind === "internal" ? 0 : 1;
    return Number(a.done) - Number(b.done) || ra - rb || a.context.localeCompare(b.context) || a.key.localeCompare(b.key, undefined, { numeric: true });
  };

  const inSprint = (id: string) => cards.filter((c) => c.sprintId === id).sort(order);
  // Backlog: anything unfinished that is not in one of the next two sprints.
  const backlog = cards.filter((c) => !c.done && (!c.sprintId || !upcomingIds.has(c.sprintId))).sort(order);

  function move(c: Card, sprintId: string | null) {
    if (c.sprintId === sprintId) return;
    if (c.item) {
      work.update(c.id, { sprint_id: sprintId });
      // Subtasks move with their task.
      for (const s of work.items) if (s.parent_id === c.id && s.sprint_id !== sprintId) work.update(s.id, { sprint_id: sprintId });
    }
    else reqs.update(c.id, { sprint_id: sprintId, status: c.status === "Submitted" && sprintId ? "Planned" : c.status });
  }

  async function createSprint() {
    setBusy(true);
    await sprintsApi.create();
    setBusy(false);
  }

  const lanes: { key: string; sprint: Sprint | undefined; title: string; cards: Card[] }[] = [
    { key: "a", sprint: first, title: first ? laneName(first, 0, first) : "This sprint", cards: first ? inSprint(first.id) : [] },
    { key: "b", sprint: second, title: second ? laneName(second, 1, first) : "Next sprint", cards: second ? inSprint(second.id) : [] },
    { key: "backlog", sprint: undefined, title: "Backlog", cards: backlog },
  ];
  const laneTarget = (i: number) => (i === 2 ? null : lanes[i].sprint?.id ?? undefined);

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
        <div className="lanes" data-drawer-keep>
          {lanes.map((lane, li) => (
            <Lane
              key={lane.key}
              title={lane.title}
              sprint={lane.sprint}
              cards={lane.cards}
              isBacklog={li === 2}
              missing={li < 2 && !lane.sprint}
              canCreate={li < 2 && !lane.sprint && (li === 0 || !!first)}
              createLabel={`Create ${nextSprint(sprintsApi.sprints).name}`}
              busy={busy}
              onCreate={createSprint}
              onDropCard={(id) => {
                const c = cards.find((x) => x.id === id);
                const target = laneTarget(li);
                if (c && target !== undefined) move(c, target);
              }}
              leftOf={li > 0 ? laneTarget(li - 1) : undefined}
              rightOf={li < 2 ? laneTarget(li + 1) : undefined}
              leftName={li > 0 ? lanes[li - 1].title : ""}
              rightName={li < 2 ? lanes[li + 1].title : ""}
              onMove={move}
              sprintName={(id) => {
                const s = id ? sprintById.get(id) : undefined;
                if (!s) return "";
                return s.starts_on > isoDay(new Date()) ? `planned for ${s.name}` : `left over from ${s.name}`;
              }}
              openId={openId}
              onOpen={(id) => setOpenId(openId === id ? null : id)}
            />
          ))}
        </div>
      )}

      {view === "board" && <SprintBoard work={work} sprints={upcoming} first={first} openId={openId} onOpen={(id) => setOpenId(openId === id ? null : id)} />}

      <TaskDrawer work={work} sprints={sprintsApi.sprints} itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function Lane({
  title,
  sprint,
  cards,
  isBacklog,
  missing,
  canCreate,
  createLabel,
  busy,
  onCreate,
  onDropCard,
  leftOf,
  rightOf,
  leftName,
  rightName,
  onMove,
  sprintName,
  openId,
  onOpen,
}: {
  title: string;
  sprint: Sprint | undefined;
  cards: Card[];
  isBacklog: boolean;
  missing: boolean;
  canCreate: boolean;
  createLabel: string;
  busy: boolean;
  onCreate: () => void;
  onDropCard: (id: string) => void;
  leftOf: string | null | undefined;
  rightOf: string | null | undefined;
  leftName: string;
  rightName: string;
  onMove: (c: Card, sprintId: string | null) => void;
  sprintName: (id: string | null) => string;
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  const [over, setOver] = useState(false);
  const work = cards.filter((c) => c.kind === "task" || c.kind === "subtask");
  const done = work.filter((c) => c.done).length;
  const pct = work.length ? Math.round((done / work.length) * 100) : 0;

  return (
    <section
      className={`lane ${over ? "drop" : ""} ${isBacklog ? "lane-backlog" : ""}`}
      aria-label={title}
      onDragOver={(e) => {
        if (missing) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDropCard(e.dataTransfer.getData("text/plain"));
      }}
    >
      <header className="lane-head">
        <div className="lane-title">
          <h2>{title}</h2>
          {sprint && isCurrent(sprint) && <span className="now">Now</span>}
          <span className="count">{cards.length}</span>
        </div>
        {sprint && (
          <>
            <p className="lane-sub">
              {sprint.name} · {sprintRange(sprint)}
            </p>
            <span className="bar bar-thin" title={`${done} of ${work.length} done`}>
              <span style={{ width: `${pct}%` }} />
            </span>
          </>
        )}
        {isBacklog && <p className="lane-sub">Not planned yet</p>}
      </header>

      {missing && (
        <div className="lane-empty">
          <p>No sprint here yet.</p>
          {canCreate && (
            <button type="button" className="btn btn-small" onClick={onCreate} disabled={busy}>
              {createLabel}
            </button>
          )}
        </div>
      )}

      {!missing && (
        <ul className="lane-cards">
          {cards.map((c) => (
            <li
              key={c.id}
              className={`pcard ${c.done ? "is-done" : ""} ${openId === c.id ? "selected" : ""}`}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", c.id);
                e.dataTransfer.effectAllowed = "move";
              }}
            >
              <div className="pcard-top">
                <span className={`kind kind-${c.kind}`}>{KIND_LABEL[c.kind]}</span>
                <span className={`dot status-${statusClass(c.status)}`} title={c.status} />
              </div>
              {c.item ? (
                <button type="button" className="pcard-title pcard-open" onClick={() => onOpen(c.id)}>
                  <span className="key">{c.key}</span> {c.title}
                </button>
              ) : (
                <Link href={`/requests?id=${c.id}`} className="pcard-title pcard-open">
                  <span className="key">{c.key}</span> {c.title}
                </Link>
              )}
              {(c.context || (isBacklog && c.sprintId)) && (
                <div className="pcard-context">
                  {c.context}
                  {isBacklog && c.sprintId && sprintName(c.sprintId) ? `${c.context ? " · " : ""}${sprintName(c.sprintId)}` : ""}
                </div>
              )}
              <div className="pcard-move">
                {leftOf !== undefined && (
                  <button type="button" className="icon-btn" aria-label={`Move to ${leftName}`} title={`Move to ${leftName}`} onClick={() => onMove(c, leftOf)}>
                    ←
                  </button>
                )}
                {rightOf !== undefined && (
                  <button type="button" className="icon-btn" aria-label={`Move to ${rightName}`} title={`Move to ${rightName}`} onClick={() => onMove(c, rightOf)}>
                    →
                  </button>
                )}
              </div>
            </li>
          ))}
          {cards.length === 0 && <li className="lane-hint">{isBacklog ? "Nothing waiting." : "Drag tasks or requests here."}</li>}
        </ul>
      )}
    </section>
  );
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

  const cards = work.items.filter((i) => i.type === "issue" && i.sprint_id === active && active !== null);
  const byId = new Map(work.items.map((i) => [i.id, i]));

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
                      {c.assignee && <div className="pcard-context">{c.assignee}</div>}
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
