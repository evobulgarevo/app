"use client";

import { useEffect, useMemo, useState } from "react";
import { REQUEST_STATUSES, RequestRow, Sprint, WorkItem, byKey, statusClass, useRequests, useSprints, useWork } from "@/lib/board";
import { AutoGrow, SprintPicker } from "@/components/ui";

// Text that saves when you leave the box, so typing does not write every key.
function SavedText({ value, onSave, placeholder, label }: { value: string; onSave: (v: string) => void; placeholder: string; label: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <AutoGrow
      value={draft}
      placeholder={placeholder}
      label={label}
      onChange={setDraft}
      onBlur={() => {
        if (draft !== value) onSave(draft);
      }}
    />
  );
}

export default function RequestsPage() {
  const reqs = useRequests();
  const work = useWork();
  const sprints = useSprints();
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);

  // Open a request directly from a link, e.g. /requests?id=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) setOpenId(id);
  }, []);

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);
  const rows = reqs.rows.filter((r) => filter === "All" || r.status === filter);

  return (
    <>
      <h1 className="page-title">Requests</h1>
      <p className="board-meta">Public updates and visible tasks go to the requester. Internal notes never do.</p>

      <div className="board-bar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
          <option value="All">All statuses</option>
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <span className="count">{rows.length}</span>
      </div>

      {reqs.error && <p className="error">{reqs.error}</p>}
      {reqs.loaded && rows.length === 0 && <p className="muted-line">No requests yet.</p>}

      <ul className="list-plain">
        {rows.map((r) => (
          <RequestItem
            key={r.id}
            row={r}
            open={openId === r.id}
            onToggle={() => setOpenId(openId === r.id ? null : r.id)}
            initiatives={initiatives.map((i) => ({ id: i.id, key: i.key, title: i.title }))}
            tasks={work.items}
            sprints={sprints.sprints}
            onPatch={(p) => reqs.update(r.id, p)}
            onItemPatch={(id, p) => work.update(id, p)}
          />
        ))}
      </ul>
    </>
  );
}

function RequestItem({
  row,
  open,
  onToggle,
  initiatives,
  tasks,
  sprints,
  onPatch,
  onItemPatch,
}: {
  row: RequestRow;
  open: boolean;
  onToggle: () => void;
  initiatives: { id: string; key: string; title: string }[];
  tasks: WorkItem[];
  sprints: Sprint[];
  onPatch: (p: Partial<RequestRow>) => void;
  onItemPatch: (id: string, p: { is_public: boolean }) => void;
}) {
  const external = row.origin === "client";
  const who = row.profiles?.name || row.profiles?.email || "Unknown";
  const linked = row.initiative_id ? tasks.find((t) => t.id === row.initiative_id) : undefined;
  const issues = linked ? tasks.filter((t) => t.parent_id === linked.id && t.type === "issue").sort(byKey) : [];

  return (
    <li className="request">
      <button type="button" className="child-row" onClick={onToggle}>
        <span className={`tag ${external ? "tag-external" : "tag-internal"}`}>{external ? "External" : "Internal"}</span>
        <span className="key">{row.key}</span>
        <span className="row-title">{row.title}</span>
        <span className="row-meta">{who}</span>
        <span className={`pill pill-${statusClass(row.status)}`}>{row.status}</span>
      </button>

      {open && (
        <div className="request-details">
          <div className="meta">
            <label className="field">
              <span className="field-label">Status</span>
              <select className={`status status-${statusClass(row.status)}`} value={row.status} onChange={(e) => onPatch({ status: e.target.value })}>
                {REQUEST_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Initiative</span>
              <select value={row.initiative_id ?? ""} onChange={(e) => onPatch({ initiative_id: e.target.value || null })}>
                <option value="">Not linked</option>
                {initiatives.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.key} {i.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Sprint</span>
              <SprintPicker value={row.sprint_id} sprints={sprints} label="Sprint" onChange={(id) => onPatch({ sprint_id: id })} />
            </label>
            <label className="field">
              <span className="field-label">Source</span>
              <select value={row.origin} onChange={(e) => onPatch({ origin: e.target.value as RequestRow["origin"] })}>
                <option value="client">External (client)</option>
                <option value="internal">Internal</option>
              </select>
            </label>
          </div>

          <div className="block">
            <h3 className="block-title">Request</h3>
            <p className="request-text">{row.description || "No description."}</p>
          </div>

          {linked && (
            <div className="block">
              <h3 className="block-title">What this request depends on</h3>
              <label className="check">
                <input
                  type="checkbox"
                  checked={linked.is_public}
                  onChange={(e) => onItemPatch(linked.id, { is_public: e.target.checked })}
                />
                Requester can see the initiative {linked.key} and its progress
              </label>
              {issues.length === 0 && <p className="muted-line">No issues under {linked.key} yet.</p>}
              <ul className="list-plain">
                {issues.map((t) => (
                  <li key={t.id} className="vis-row">
                    <label className="check">
                      <input type="checkbox" checked={t.is_public} onChange={(e) => onItemPatch(t.id, { is_public: e.target.checked })} aria-label={`Show ${t.key} to requester`} />
                    </label>
                    <span className="key">{t.key}</span>
                    <span className="row-title">{t.title}</span>
                    <span className={`pill pill-${statusClass(t.status)}`}>{t.status}</span>
                  </li>
                ))}
              </ul>
              <p className="muted-line">Tick an issue to show it to the requester as one of the tasks needed.</p>
            </div>
          )}

          <div className="block">
            <h3 className="block-title">Public update · the requester sees this</h3>
            <SavedText value={row.public_update} placeholder="A progress update for the requester" label="Public update" onSave={(v) => onPatch({ public_update: v })} />
          </div>

          <details className="fold">
            <summary>Internal notes · never shown to the requester</summary>
            <div className="fold-body">
              <SavedText value={row.internal_notes} placeholder="Internal notes" label="Internal notes" onSave={(v) => onPatch({ internal_notes: v })} />
            </div>
          </details>
        </div>
      )}
    </li>
  );
}
