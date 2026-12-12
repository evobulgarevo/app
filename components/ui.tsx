"use client";

import { useEffect, useRef, useState } from "react";
import { PRIORITIES, Priority, Sprint, sprintLabel, statusClass, currentSprint } from "@/lib/board";
import { supabase } from "@/lib/supabase";

// Textarea that grows with its content, so it never needs scrolling.
export function AutoGrow({
  value,
  onChange,
  placeholder,
  label,
  onBlur,
  rows = 1,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  onBlur?: () => void;
  rows?: number;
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
      className="autogrow"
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
      className={`status status-${statusClass(value)}`}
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
    <select value={value} onChange={(e) => onChange(e.target.value as Priority)} aria-label={label}>
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
    </select>
  );
}

// Choose the sprint for an item, or Backlog for none.
export function SprintPicker({
  value,
  sprints,
  label,
  onChange,
}: {
  value: string | null;
  sprints: Sprint[];
  label: string;
  onChange: (id: string | null) => void;
}) {
  const now = currentSprint(sprints);
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-label={label}>
      <option value="">Backlog</option>
      {sprints.map((s) => (
        <option key={s.id} value={s.id}>
          {sprintLabel(s)}
          {now?.id === s.id ? " (now)" : ""}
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
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder: string;
  label: string;
}) {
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
        aria-label="Edit title"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <label className="field-label" htmlFor="title-draft">
          Title
        </label>
        <input
          id="title-draft"
          className="dialog-input"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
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
    await supabase.from("comments").insert({ target_type: "work_item", target_id: itemId, body });
    setDraft("");
    load();
  }

  async function remove(id: string) {
    await supabase.from("comments").delete().eq("id", id);
    load();
  }

  return (
    <div>
      <h3 className="block-title">
        Discussion <span className="count">{comments.length}</span>
      </h3>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div className="comment-head">
                <span className="comment-time">{new Date(c.created_at).toLocaleString()}</span>
                <button type="button" className="ghost" aria-label="Delete comment" onClick={() => remove(c.id)}>
                  ×
                </button>
              </div>
              <div className="comment-text">{c.body}</div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="add-row">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a comment"
          aria-label="New comment"
        />
        <button type="submit">Comment</button>
      </form>
    </div>
  );
}
