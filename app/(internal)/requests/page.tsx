"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { REQUEST_STATUSES, RequestRow, Sprint, WorkItem, byKey, quarterLabel, statusClass, useRequests, useSprints, useWork } from "@/lib/board";
import { SavedArea, SprintPicker, StatusToggle } from "@/components/ui";

type Tab = "review" | "open" | "closed";
const TAB_LABEL: Record<Tab, string> = { review: "To review", open: "In flight", closed: "Closed" };

function tabOf(r: RequestRow): Tab {
  if (r.status === "Submitted" || r.status === "Under review") return "review";
  if (r.status === "Done" || r.status === "Declined") return "closed";
  return "open";
}

// Requests: incoming asks from clients and the team. Pick one to triage it.
export default function RequestsPage() {
  const reqs = useRequests();
  const work = useWork();
  const sprintsApi = useSprints();
  const [tab, setTab] = useState<Tab>("review");
  const [openId, setOpenId] = useState<string | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);

  useEffect(() => {
    setLinkId(new URLSearchParams(window.location.search).get("id"));
  }, []);
  useEffect(() => {
    if (!linkId || !reqs.loaded) return;
    const r = reqs.rows.find((x) => x.id === linkId);
    setLinkId(null);
    if (r) {
      setTab(tabOf(r));
      setOpenId(r.id);
    }
  }, [linkId, reqs.loaded, reqs.rows]);

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);
  const counts = { review: 0, open: 0, closed: 0 };
  for (const r of reqs.rows) counts[tabOf(r)]++;
  const rows = reqs.rows.filter((r) => tabOf(r) === tab);
  const selected = reqs.rows.find((r) => r.id === openId) ?? (rows[0] && !openId ? rows[0] : undefined);

  return (
    <div className="split">
      <aside className="split-list" aria-label="Requests">
        <div className="split-list-head">
          <h1>Requests</h1>
          <span className="count">{reqs.rows.length}</span>
        </div>
        <div className="tabs tabs-full" role="tablist" aria-label="Show">
          {(["review", "open", "closed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? "tab active" : "tab"}
              onClick={() => {
                setTab(t);
                setOpenId(null);
              }}
            >
              {TAB_LABEL[t]}
              {counts[t] > 0 && <span className="tab-count">{counts[t]}</span>}
            </button>
          ))}
        </div>

        {reqs.error && <p className="error">{reqs.error}</p>}
        {reqs.loaded && rows.length === 0 && <p className="empty">{tab === "review" ? "Nothing to review." : "Nothing here."}</p>}

        <ul className="ini-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className={`ini-item ${selected?.id === r.id ? "active" : ""}`} onClick={() => setOpenId(r.id)}>
                <span className="ini-title">{r.title}</span>
                <span className="ini-meta">
                  <span className={r.origin === "client" ? "text-client" : "text-internal"}>{r.origin === "client" ? "Client" : "Internal"}</span>
                  <span>{r.profiles?.name || r.profiles?.email || "Unknown"}</span>
                  <span className={`pill pill-small status-${statusClass(r.status)}`}>{r.status}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="split-detail">
        {selected ? (
          <RequestView
            key={selected.id}
            row={selected}
            initiatives={initiatives}
            items={work.items}
            columns={work.columns}
            sprints={sprintsApi.sprints}
            onPatch={(p) => reqs.update(selected.id, p)}
            onItemPatch={(id, p) => work.update(id, p)}
          />
        ) : (
          <div className="empty-state">
            <h2>No request selected</h2>
            <p>Clients send requests from their view. Pick one on the left to review, plan, and update it.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function RequestView({
  row,
  initiatives,
  items,
  columns,
  sprints,
  onPatch,
  onItemPatch,
}: {
  row: RequestRow;
  initiatives: WorkItem[];
  items: WorkItem[];
  columns: string[];
  sprints: Sprint[];
  onPatch: (p: Partial<RequestRow>) => void;
  onItemPatch: (id: string, p: Partial<WorkItem>) => void;
}) {
  const client = row.origin === "client";
  const who = row.profiles?.name || row.profiles?.email || "Unknown";
  const linked = row.initiative_id ? items.find((t) => t.id === row.initiative_id) : undefined;
  const tasks = linked ? items.filter((t) => t.parent_id === linked.id && t.type === "issue").sort(byKey) : [];
  const shown = tasks.filter((t) => t.is_public);

  return (
    <article className="doc">
      <div className="doc-bar">
        <span className="key">{row.key}</span>
        <select
          className={`pill-select status-${statusClass(row.status)}`}
          value={row.status}
          onChange={(e) => onPatch({ status: e.target.value })}
          aria-label="Status"
        >
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <SprintPicker value={row.sprint_id} sprints={sprints} label="Sprint" onChange={(id) => onPatch({ sprint_id: id, status: id && row.status === "Submitted" ? "Planned" : row.status })} />
        <span className="spacer" />
        <select className="plain-select" value={row.origin} onChange={(e) => onPatch({ origin: e.target.value as RequestRow["origin"] })} aria-label="Source">
          <option value="client">From a client</option>
          <option value="internal">Internal</option>
        </select>
      </div>

      <h2 className="doc-title">{row.title}</h2>
      <p className="subtle">
        <span className={client ? "text-client" : "text-internal"}>{client ? "Client request" : "Internal request"}</span> from {who} ·{" "}
        {new Date(row.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
      </p>
      <p className="doc-text doc-quote">{row.description || "No description."}</p>

      <section className="section">
        <div className="section-head">
          <h3>Work</h3>
        </div>
        <label className="field-row">
          <span className="label">Initiative</span>
          <select className="plain-select" value={row.initiative_id ?? ""} onChange={(e) => onPatch({ initiative_id: e.target.value || null })}>
            <option value="">Not linked yet</option>
            {initiatives.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
          {linked && (
            <Link href={`/work?item=${linked.id}`} className="link">
              Open
            </Link>
          )}
        </label>
        {linked && (
          <>
            <p className="subtle">
              {linked.quarter ? `Planned for ${quarterLabel(linked.quarter)}.` : "No quarter yet."} Tick the tasks the client should see.
            </p>
            {tasks.length === 0 && <p className="empty">No tasks under this initiative yet.</p>}
            <ul className="tasks">
              {tasks.map((t) => (
                <li key={t.id} className={`task ${t.status === "Done" ? "is-done" : ""}`}>
                  <div className="task-row">
                    <StatusToggle status={t.status} columns={columns} label={t.title} onChange={(s) => onItemPatch(t.id, { status: s })} />
                    <span className="task-title task-title-static">{t.title}</span>
                    <label className="eye" title="Visible to the client">
                      <input type="checkbox" checked={t.is_public} onChange={(e) => onItemPatch(t.id, { is_public: e.target.checked })} />
                      <span>{t.is_public ? "Shown" : "Hidden"}</span>
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="section client-box">
        <div className="section-head">
          <h3>What the client sees</h3>
        </div>
        {linked && (
          <label className="switch-row">
            <input type="checkbox" checked={linked.is_public} onChange={(e) => onItemPatch(linked.id, { is_public: e.target.checked })} />
            <span>Share the plan: quarter, progress, and {shown.length} shown task{shown.length === 1 ? "" : "s"}</span>
          </label>
        )}
        <SavedArea value={row.public_update} placeholder="Write an update for the client…" label="Update for the client" onSave={(v) => onPatch({ public_update: v })} />
        <p className="subtle">Status, sprint, and plan changes appear on their timeline automatically.</p>
      </section>

      <details className="fold">
        <summary>
          Internal notes<span className="fold-note">Never shown to clients</span>
        </summary>
        <div className="fold-body">
          <SavedArea value={row.internal_notes} placeholder="Notes for the team" label="Internal notes" onSave={(v) => onPatch({ internal_notes: v })} />
        </div>
      </details>
    </article>
  );
}
