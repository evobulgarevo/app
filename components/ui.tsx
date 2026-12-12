"use client";

import { useEffect, useRef, useState } from "react";
import {
  PRIORITIES,
  Priority,
  Sprint,
  isCurrent,
  nextStatus,
  sprintRange,
  statusClass,
  upcomingSprints,
} from "@/lib/board";
import { supabase } from "@/lib/supabase";

// Textarea that grows with its content, so it never needs scrolling.
export function AutoGrow({
  value,
  onChange,
  placeholder,
  label,
  onBlur,
  rows = 1,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  onBlur?: () => void;
  rows?: number;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`autogrow ${className}`}
      value={value}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
    />
  );
}

export function StatusSelect({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: string[];
  onChange: (s: string) => void;
  label: string;
}) {
  // Keep the current value selectable even if its column was removed.
  const list = options.includes(value) ? options : [value, ...options];
  return (
    <select
      className={`pill-select status-${statusClass(value)}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
    >
      {list.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

// A round checkbox-like button. Each click moves to the next status.
export function StatusToggle({
  status,
  columns,
  onChange,
  label,
}: {
  status: string;
  columns: string[];
  onChange: (s: string) => void;
  label: string;
}) {
  const i = columns.indexOf(status);
  const state = status === "Done" || i === columns.length - 1 ? "done" : i <= 0 ? "todo" : "doing";
  return (
    <button
      type="button"
      className={`st st-${state}`}
      title={`${status} · click for ${nextStatus(status, columns)}`}
      aria-label={`${label}: ${status}. Click to change.`}
      onClick={() => onChange(nextStatus(status, columns))}
    >
      {state === "done" ? "✓" : ""}
    </button>
  );
}

export function PrioritySelect({
  value,
  onChange,
  label,
}: {
  value: Priority;
  onChange: (p: Priority) => void;
  label: string;
}) {
  return (
    <select className="plain-select" value={value} onChange={(e) => onChange(e.target.value as Priority)} aria-label={label}>
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
    </select>
  );
}

// Choose a sprint. Only the next two sprints are offered, plus the item's
// current sprint if it is an older one.
export function SprintPicker({
  value,
  sprints,
  label,
  onChange,
  className = "chip-select",
}: {
  value: string | null;
  sprints: Sprint[];
  label: string;
  onChange: (id: string | null) => void;
  className?: string;
}) {
  const options = upcomingSprints(sprints);
  const extra = value && !options.some((s) => s.id === value) ? sprints.find((s) => s.id === value) : undefined;
  return (
    <select
      className={`${className} ${value ? "has-value" : ""}`}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      aria-label={label}
    >
      <option value="">No sprint</option>
      {extra && <option value={extra.id}>{extra.name} (ended)</option>}
      {options.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name} · {sprintRange(s)}
          {isCurrent(s) ? " · now" : ""}
        </option>
      ))}
    </select>
  );
}

// Text that is saved to the database when you leave the field, not on every key.
export function SavedArea({
  value,
  onSave,
  placeholder,
  label,
  className = "",
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <AutoGrow
      value={draft}
      placeholder={placeholder}
      label={label}
      className={className}
      onChange={setDraft}
      onBlur={() => {
        if (draft !== value) onSave(draft);
      }}
    />
  );
}

export function SavedInput({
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
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      className="plain-input"
      value={draft}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== value) onSave(draft.trim());
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

// A one-line "type and press Enter" field for adding things quickly.
export function QuickAdd({
  placeholder,
  label,
  onAdd,
  className = "",
}: {
  placeholder: string;
  label: string;
  onAdd: (title: string) => void | Promise<unknown>;
  className?: string;
}) {
  const [title, setTitle] = useState("");
  return (
    <form
      className={`quick-add ${className}`}
      onSubmit={async (e) => {
        e.preventDefault();
        const t = title.trim();
        if (!t) return;
        setTitle("");
        await onAdd(t);
      }}
    >
      <span className="quick-plus" aria-hidden="true">
        +
      </span>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} aria-label={label} />
      {title.trim() && (
        <button type="submit" className="btn btn-small">
          Add
        </button>
      )}
    </form>
  );
}

// Dialog for editing a title. Titles are never edited in place.
export function TitleDialog({
  title,
  onSave,
  onClose,
}: {
  title: string;
  onSave: (t: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(title);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = draft.trim();
    if (t) onSave(t);
    onClose();
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Rename"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <label className="label" htmlFor="title-draft">
          Name
        </label>
        <input id="title-draft" className="dialog-input" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

type Comment = { id: string; body: string; created_at: string };

// Internal-only discussion on any work item.
export function Comments({ itemId }: { itemId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");

  async function load() {
    const { data } = await supabase
      .from("comments")
      .select("id, body, created_at")
      .eq("target_type", "work_item")
      .eq("target_id", itemId)
      .order("created_at", { ascending: true });
    setComments((data ?? []) as Comment[]);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    await supabase.from("comments").insert({ target_type: "work_item", target_id: itemId, body });
    load();
  }

  async function remove(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
    await supabase.from("comments").delete().eq("id", id);
    load();
  }

  return (
    <div className="comments">
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div className="comment-head">
                <span className="comment-time">{new Date(c.created_at).toLocaleString()}</span>
                <button type="button" className="icon-btn" aria-label="Delete comment" onClick={() => remove(c.id)}>
                  ×
                </button>
              </div>
              <div className="comment-text">{c.body}</div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="comment-form">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a comment…" aria-label="New comment" />
        {draft.trim() && (
          <button type="submit" className="btn btn-small">
            Send
          </button>
        )}
      </form>
    </div>
  );
}
