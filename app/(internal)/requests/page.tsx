"use client";

import { useMemo, useState } from "react";
import { REQUEST_STATUSES, RequestRow, byKey, statusClass, useRequests, useWork } from "@/lib/board";
import { AutoGrow } from "@/components/ui";

// Text that saves when you leave the box, so typing does not write every key.
function SavedText({
  value,
  onSave,
  placeholder,
  label,
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <AutoGrow
      value={draft}
      placeholder={placeholder}
      label={label}
      onChange={(v) => setDraft(v)}
      onBlur={() => {
        if (draft !== value) onSave(draft);
      }}
    />
  );
}

export default function RequestsPage() {
  const reqs = useRequests();
  const work = useWork();
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);

  const epics = useMemo(() => work.items.filter((i) => i.type === "epic").sort(byKey), [work.items]);
  const rows = useMemo(
    () => reqs.rows.filter((r) => filter === "All" || r.status === filter),
    [reqs.rows, filter]
  );

  return (
    <>
      <h1 className="page-title">Requests</h1>
      <p className="board-meta">
        Requests from users. Public updates are visible to the requester. Internal notes are not.
      </p>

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
            epics={epics.map((e) => ({ id: e.id, key: e.key, title: e.title }))}
            onPatch={(p) => reqs.update(r.id, p)}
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
  epics,
  onPatch,
}: {
  row: RequestRow;
  open: boolean;
  onToggle: () => void;
  epics: { id: string; key: string; title: string }[];
  onPatch: (p: Partial<RequestRow>) => void;
}) {
  return (
    <li className="request">
      <button type="button" className="child-row" onClick={onToggle}>
        <span className="key">{row.key}</span>
        <span className="row-title">{row.title}</span>
        <span className="row-meta">{row.profiles?.name || row.profiles?.email || "Unknown"}</span>
        <span className={`pill pill-${statusClass(row.status)}`}>{row.status}</span>
      </button>

      {open && (
        <div className="request-details">
          <div className="meta">
            <label className="field">
              <span className="field-label">Status</span>
              <select
                className={`status status-${statusClass(row.status)}`}
                value={row.status}
                onChange={(e) => onPatch({ status: e.target.value })}
              >
                {REQUEST_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Planned under epic</span>
              <select value={row.initiative_id ?? ""} onChange={(e) => onPatch({ initiative_id: e.target.value || null })}>
                <option value="">Not planned yet</option>
                {epics.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.key} {e.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="block">
            <h3 className="block-title">Request</h3>
            <p className="request-text">{row.description || "No description."}</p>
          </div>

          <div className="block">
            <h3 className="block-title">Public update · the requester sees this</h3>
            <SavedText
              value={row.public_update}
              placeholder="A progress update for the requester"
              label="Public update"
              onSave={(v) => onPatch({ public_update: v })}
            />
          </div>

          <div className="block">
            <h3 className="block-title">Internal notes · never shown to the requester</h3>
            <SavedText
              value={row.internal_notes}
              placeholder="Internal notes"
              label="Internal notes"
              onSave={(v) => onPatch({ internal_notes: v })}
            />
          </div>
        </div>
      )}
    </li>
  );
}
