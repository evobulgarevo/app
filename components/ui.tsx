"use client";

import { useEffect, useRef, useState } from "react";
import {
  POINTS,
  PRIORITIES,
  Priority,
  Sprint,
  isCurrent,
  laneName,
  nextStatus,
  sprintRange,
  statusClass,
  upcomingSprints,
} from "@/lib/board";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/lib/auth";

// Textarea that grows with its content, so it never needs scrolling.
export function AutoGrow({
  value,
  onChange,
  placeholder,
  label,
  onBlur,
  rows = 1,
  className = "",
  autoFocus = false,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  onBlur?: () => void;
  rows?: number;
  className?: string;
  autoFocus?: boolean;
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
      autoFocus={autoFocus}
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
  const options = upcomingSprints(sprints, 3);
  const extra = value && !options.some((s) => s.id === value) ? sprints.find((s) => s.id === value) : undefined;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <select
      className={`${className} ${value ? "has-value" : ""}`}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      aria-label={label}
    >
      <option value="">Backlog (no sprint)</option>
      {extra && (
        <option value={extra.id}>
          {extra.name} · {extra.starts_on > today ? "later" : "ended"}
        </option>
      )}
      {options.map((s, i) => (
        <option key={s.id} value={s.id}>
          {i === 2 ? "Following sprint" : laneName(s, i, options[0])} · {sprintRange(s)}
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

type Comment = {
  id: string;
  body: string;
  created_at: string;
  parent_id: string | null;
  author_id: string | null;
  author: { name: string; email: string } | null;
};

function when(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function CommentForm({
  placeholder,
  label,
  autoFocus,
  onSend,
  onCancel,
}: {
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  onSend: (body: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState("");
  return (
    <form
      className="comment-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = draft.trim();
        if (!body) return;
        setDraft("");
        await onSend(body);
      }}
    >
      <input
        autoFocus={autoFocus}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && onCancel) {
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder={placeholder}
        aria-label={label}
      />
      {draft.trim() && (
        <button type="submit" className="btn btn-small">
          Send
        </button>
      )}
      {onCancel && !draft.trim() && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  );
}

// Internal discussion on any work item: each comment shows who wrote it,
// and anyone on the team can reply in a thread under it.
export function Comments({ itemId }: { itemId: string }) {
  const me = useMe();
  const [comments, setComments] = useState<Comment[]>([]);
  const [replyTo, setReplyTo] = useState<string | null>(null);

  async function load() {
    const base = () => supabase.from("comments").select("id, body, created_at, parent_id, author_id").eq("target_type", "work_item").eq("target_id", itemId);
    const withNames = await supabase
      .from("comments")
      .select("id, body, created_at, parent_id, author_id, author:profiles!comments_author_profile_fkey(name, email)")
      .eq("target_type", "work_item")
      .eq("target_id", itemId)
      .order("created_at", { ascending: true });
    if (!withNames.error) {
      setComments((withNames.data ?? []) as unknown as Comment[]);
      return;
    }
    // If names can't be looked up, still show the comments.
    const { data } = await base().order("created_at", { ascending: true });
    setComments(((data ?? []) as Omit<Comment, "author">[]).map((c) => ({ ...c, author: null })));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  async function send(body: string, parentId: string | null) {
    // Show it at once, then replace it with the saved row.
    const temp: Comment = {
      id: `temp-${Date.now()}`,
      body,
      created_at: new Date().toISOString(),
      parent_id: parentId,
      author_id: me.id,
      author: { name: me.name, email: me.email },
    };
    setComments((prev) => [...prev, temp]);
    setReplyTo(null);
    await supabase.from("comments").insert({ target_type: "work_item", target_id: itemId, body, parent_id: parentId });
    load();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this comment and its replies?")) return;
    setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id));
    await supabase.from("comments").delete().eq("id", id);
    load();
  }

  const roots = comments.filter((c) => !c.parent_id);
  const repliesOf = (id: string) => comments.filter((c) => c.parent_id === id);

  function Item({ c, reply }: { c: Comment; reply?: boolean }) {
    const name = c.author?.name || c.author?.email || "Someone";
    const mine = !!me.id && c.author_id === me.id;
    return (
      <div className={`comment ${reply ? "comment-reply" : ""}`}>
        <span className="avatar avatar-small" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <div className="comment-main">
          <div className="comment-head">
            <span className="comment-author">{mine ? `${name} (you)` : name}</span>
            <span className="comment-time" title={new Date(c.created_at).toLocaleString()}>
              {when(c.created_at)}
            </span>
          </div>
          <div className="comment-text">{c.body}</div>
          <div className="comment-actions">
            {!reply && (
              <button type="button" className="comment-action" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
                Reply
              </button>
            )}
            {mine && !c.id.startsWith("temp-") && (
              <button type="button" className="comment-action comment-delete" onClick={() => remove(c.id)}>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="comments">
      {roots.length > 0 && (
        <ul className="comment-list">
          {roots.map((c) => {
            const replies = repliesOf(c.id);
            return (
              <li key={c.id} className="thread">
                <Item c={c} />
                {(replies.length > 0 || replyTo === c.id) && (
                  <div className="replies">
                    {replies.map((r) => (
                      <Item key={r.id} c={r} reply />
                    ))}
                    {replyTo === c.id && (
                      <CommentForm
                        autoFocus
                        placeholder={`Reply to ${c.author?.name || "this comment"}…`}
                        label="Reply"
                        onSend={(body) => send(body, c.id)}
                        onCancel={() => setReplyTo(null)}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <CommentForm placeholder="Write a comment…" label="New comment" onSend={(body) => send(body, null)} />
    </div>
  );
}

// Story points, 1 to 8. Clicking the chosen value again clears it.
export function PointsPicker({
  value,
  onChange,
  label = "Story points",
  compact = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label?: string;
  compact?: boolean;
}) {
  return (
    <span className={`seg ${compact ? "seg-compact" : ""}`} role="group" aria-label={label} title={label}>
      {POINTS.map((p) => (
        <button
          key={p}
          type="button"
          className={value === p ? "on" : ""}
          aria-pressed={value === p}
          onClick={() => onChange(value === p ? null : p)}
        >
          {p}
        </button>
      ))}
    </span>
  );
}

// A small read-only points badge.
export function Points({ value }: { value: number | null | undefined }) {
  return (
    <span className={`pts ${value ? "" : "pts-empty"}`} title={value ? `${value} story points` : "Not estimated"}>
      {value ?? "–"}
    </span>
  );
}

// One click to plan: this sprint, next sprint, or back to the backlog.
export function SprintButtons({
  value,
  sprints,
  onChange,
  label = "Sprint",
  count = 3,
  compact = false,
}: {
  value: string | null;
  sprints: Sprint[];
  onChange: (id: string | null) => void;
  label?: string;
  count?: number;
  compact?: boolean;
}) {
  const upcoming = upcomingSprints(sprints, count);
  const inUpcoming = !!value && upcoming.some((s) => s.id === value);
  const other = value && !inUpcoming ? sprints.find((s) => s.id === value) : undefined;
  return (
    <span className={`seg ${compact ? "seg-compact" : ""}`} role="group" aria-label={label}>
      {upcoming.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className={value === s.id ? "on" : ""}
          aria-pressed={value === s.id}
          title={`${s.name} · ${sprintRange(s)}`}
          onClick={() => onChange(s.id)}
        >
          {i === 2 ? "Following" : laneName(s, i, upcoming[0])}
        </button>
      ))}
      <button type="button" className={!value || other ? "on" : ""} aria-pressed={!value} title={other ? `Was in ${other.name}` : "Not planned"} onClick={() => onChange(null)}>
        Backlog
      </button>
    </span>
  );
}