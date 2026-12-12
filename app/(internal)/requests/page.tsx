"use client";

import { useMemo, useState } from "react";
import { REQUEST_STATUSES, RequestRow, statusClass, useBoard, useRequests } from "@/lib/board";
import { AutoGrow } from "@/components/initiatives-ui";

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
  const board = useBoard();
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = useMemo(
    () => reqs.rows.filter((r) => filter === "All" || r.status === filter),
    [reqs.rows, filter]
  );

  function linkName(id: string | null) {
    if (!id) return "Not linked";
    const i = board.initiatives.find((x) => x.id === id);
    return i ? `${i.key} ${i.title}` : "Not linked";
  }

  return (
    <>
      <h1 className="page-title">Requests</h1>
      <p className="board-meta">Requests from users. Public updates are visible to the requester; internal notes are not.</p>

      <div className="filter-row">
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

      <ul className="sub-list">
        {rows.map((r) => (
          <RequestItem
            key={r.id}
            row={r}
            open={openId === r.id}
            onToggle={() => setOpenId(openId === r.id ? null : r.id)}
            initiatives={board.initiatives.map((i) => ({ id: i.id, key: i.key, title: i.title }))}
            linkName={linkName(r.initiative_id)}
            onPatch={(p) => reqs.updateRequest(r.id, p)}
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
  linkName,
  onPatch,
}: {
  row: RequestRow;
  open: boolean;
  onToggle: () => void;
  initiatives: { id: string; key: string; title: string }[];
  linkName: string;
  onPatch: (p: Partial<RequestRow>) => void;
}) {
  return (
    <li className="request">
      <button type="button" className="sub-row" onClick={onToggle}>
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
              <span className="field-label">Linked initiative</span>
              <select
                value={row.initiative_id ?? ""}
                onChange={(e) => onPatch({ initiative_id: e.target.value || null })}
              >
                <option value="">Not linked</option>
                {initiatives.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.key} {i.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted-line">Currently linked to: {linkName}</p>

          <div className="block">
            <h3 className="block-title">Request</h3>
            <p className="request-text">{row.description || "No description."}</p>
          </div>

          <div className="block">
            <h3 className="block-title">Public update · the requester sees this</h3>
            <SavedText
              value={row.public_update}
              placeholder="Progress update for the requester"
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
