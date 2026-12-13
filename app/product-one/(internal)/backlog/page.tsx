"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WorkItem, byKey, byRank, isoDay, laneName, taskPoints, upcomingSprints, useRequests, useSprints, useWork } from "@/lib/board";
import { Points, StatusToggle } from "@/components/ui";
import { TaskDrawer } from "@/components/TaskPanel";

type Filter = "all" | "tasks" | "requests";

type Row = {
  id: string;
  key: string;
  title: string;
  kind: "task" | "subtask" | "client" | "internal";
  status: string;
  sprintId: string | null;
  points: number | null;
  item?: WorkItem;
  parentKey?: string;
  subCount?: number;
};

// Everything that is not planned into this sprint or the next.
// Grouped by initiative, with one-click buttons to plan each item.
export default function BacklogPage() {
  const work = useWork();
  const reqs = useRequests();
  const sprintsApi = useSprints();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const upcoming = upcomingSprints(sprintsApi.sprints);
  const upcomingIds = new Set(upcoming.map((s) => s.id));
  const sprintById = new Map(sprintsApi.sprints.map((s) => [s.id, s]));
  const byId = useMemo(() => new Map(work.items.map((i) => [i.id, i])), [work.items]);
  const today = isoDay(new Date());
  const waiting = (sprintId: string | null) => !sprintId || !upcomingIds.has(sprintId);

  const q = query.trim().toLowerCase();
  const matches = (r: { key: string; title: string }) => !q || r.title.toLowerCase().includes(q) || r.key.toLowerCase().includes(q);

  // Tasks waiting, grouped under their initiative. Subtasks of a waiting task
  // travel with it (shown as a count); a subtask waiting on its own is listed.
  const taskRows: Row[] = work.items
    .filter((i) => i.status !== "Done" && waiting(i.sprint_id))
    .filter((i) => {
      if (i.type === "issue") return true;
      if (i.type !== "subtask") return false;
      const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
      return !parent || !waiting(parent.sprint_id) || parent.status === "Done";
    })
    .map((i) => {
      const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
      return {
        id: i.id,
        key: i.key,
        title: i.title,
        kind: i.type === "issue" ? "task" : "subtask",
        status: i.status,
        sprintId: i.sprint_id,
        points: i.type === "issue" ? taskPoints(i, work.items) : i.points,
        item: i,
        parentKey: i.type === "subtask" ? parent?.key : undefined,
        subCount: work.items.filter((s) => s.parent_id === i.id && s.status !== "Done" && waiting(s.sprint_id)).length,
      } as Row;
    })
    .filter(matches);

  const initiativeOf = (r: Row) => {
    let it = r.item;
    while (it && it.type !== "initiative") it = it.parent_id ? byId.get(it.parent_id) : undefined;
    return it;
  };

  // One group per initiative, in roadmap priority order; loose tasks last.
  const groups = new Map<string, { ini?: WorkItem; title: string; key: string; rows: Row[] }>();
  for (const r of taskRows) {
    const ini = initiativeOf(r);
    const gid = ini?.id ?? "none";
    if (!groups.has(gid)) groups.set(gid, { ini, key: ini?.key ?? "", title: ini?.title ?? "No initiative", rows: [] });
    groups.get(gid)!.rows.push(r);
  }
  const taskGroups = [...groups.entries()]
    .map(([id, g]) => ({ id, ...g, rows: g.rows.sort(byKey) }))
    .sort((a, b) => (!a.ini ? 1 : !b.ini ? -1 : byRank(a.ini, b.ini)));

  const requestRows: Row[] = reqs.rows
    .filter((r) => !["Done", "Declined"].includes(r.status) && waiting(r.sprint_id))
    .map((r) => ({
      id: r.id,
      key: r.key,
      title: r.title,
      kind: (r.origin === "client" ? "client" : "internal") as Row["kind"],
      status: r.status,
      sprintId: r.sprint_id,
      points: r.points,
    }))
    .filter(matches)
    .sort((a, b) => b.key.localeCompare(a.key, undefined, { numeric: true }));

  const taskCount = taskRows.length;
  const total = (rows: Row[]) => rows.reduce((n, r) => n + (r.points ?? 0), 0);

  function plan(r: Row, sprintId: string) {
    if (r.item) {
      // Unfinished subtasks waiting with the task come along.
      for (const s of work.items) if (s.parent_id === r.id && s.status !== "Done" && waiting(s.sprint_id)) work.update(s.id, { sprint_id: sprintId });
      work.update(r.id, { sprint_id: sprintId });
    } else {
      reqs.update(r.id, { sprint_id: sprintId, status: r.status === "In progress" ? r.status : "Planned" });
    }
  }

  const note = (r: Row) => {
    if (!r.sprintId) return "";
    const s = sprintById.get(r.sprintId);
    if (!s) return "";
    return s.starts_on > today ? `Planned for ${s.name}` : `Left over from ${s.name}`;
  };

  const renderRow = (r: Row) => (
    <li key={r.id} className={`bk-row ${openId === r.id ? "selected" : ""}`}>
      <span className="bl-status">
        {r.item ? (
          <StatusToggle status={r.status} columns={work.columns} label={r.title} onChange={(s) => work.update(r.id, { status: s })} />
        ) : (
          <span className={`origin-dot ${r.kind === "client" ? "is-client" : "is-internal"}`} title={r.kind === "client" ? "Client request" : "Internal request"} />
        )}
      </span>
      <span className="key bk-key">{r.key}</span>
      <span className="bk-main">
        {r.parentKey && <span className="sub-of">Subtask of {r.parentKey}</span>}
        {r.item ? (
          <button type="button" className="bl-title-btn" onClick={() => setOpenId(openId === r.id ? null : r.id)}>
            {r.title}
          </button>
        ) : (
          <Link href={`/product-one/requests?id=${r.id}`} className="bl-title-btn">
            {r.title}
          </Link>
        )}
        {!!r.subCount && <span className="mini-chip" title="Subtasks that come along when you plan this">{r.subCount} subtasks</span>}
        {!r.item && <span className="bk-status">{r.status}</span>}
      </span>
      {note(r) && <span className="bl-note">{note(r)}</span>}
      <Points value={r.points} />
      <span className="bk-plan">
        {upcoming.map((s, i) => (
          <button key={s.id} type="button" className="btn btn-small" title={`Plan into ${s.name}`} onClick={() => plan(r, s.id)}>
            {laneName(s, i, upcoming[0])}
          </button>
        ))}
      </span>
    </li>
  );

  const showTasks = filter !== "requests";
  const showRequests = filter !== "tasks";

  return (
    <div className="page">
      <header className="page-header page-header-row">
        <div>
          <h1>Backlog</h1>
          <p className="subtle">Everything not planned yet. Plan an item into a sprint with one click.</p>
        </div>
        <Link href="/product-one/sprints" className="btn btn-small">
          Open sprints
        </Link>
      </header>

      <div className="bk-toolbar">
        <div className="tabs" role="tablist" aria-label="Show">
          {(
            [
              ["all", "All", taskCount + requestRows.length],
              ["tasks", "Tasks", taskCount],
              ["requests", "Requests", requestRows.length],
            ] as [Filter, string, number][]
          ).map(([f, label, n]) => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? "tab active" : "tab"} onClick={() => setFilter(f)}>
              {label} <span className="tab-count">{n}</span>
            </button>
          ))}
        </div>
        <input className="search bk-search" placeholder="Filter by title or number" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filter the backlog" />
      </div>

      {(work.error || reqs.error) && <p className="error">{work.error || reqs.error}</p>}

      {upcoming.length === 0 && <p className="empty">Create a sprint on the Sprints page to start planning.</p>}

      <div className="bk-groups" data-drawer-keep>
        {showRequests && requestRows.length > 0 && (
          <section className="bk-group">
            <header className="bk-group-head">
              <h2>
                <span className="origin-dot is-client" aria-hidden="true" />
                Requests
              </h2>
              <span className="bk-group-meta">
                {requestRows.length} waiting · {total(requestRows)} points
              </span>
            </header>
            <ul className="bk-rows">{requestRows.map(renderRow)}</ul>
          </section>
        )}

        {showTasks &&
          taskGroups.map((g) => (
            <section key={g.id} className="bk-group">
              <header className="bk-group-head">
                <h2>
                  {g.ini && <span className="kind-ini" title="Initiative" />}
                  {g.key && <span className="key">{g.key}</span>}
                  {g.ini ? (
                    <Link href={`/product-one/work?item=${g.ini.id}`} className="bk-group-link">
                      {g.title}
                    </Link>
                  ) : (
                    g.title
                  )}
                </h2>
                <span className="bk-group-meta">
                  {g.rows.length} {g.rows.length === 1 ? "item" : "items"} · {total(g.rows)} points
                </span>
              </header>
              <ul className="bk-rows">{g.rows.map(renderRow)}</ul>
            </section>
          ))}

        {work.loaded && reqs.loaded && taskCount + requestRows.length === 0 && (
          <p className="empty">{q ? "Nothing matches that filter." : "The backlog is empty. Everything is planned."}</p>
        )}
      </div>

      <TaskDrawer work={work} sprints={sprintsApi.sprints} itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
