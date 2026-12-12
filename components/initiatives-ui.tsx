"use client";

import { useEffect, useRef, useState } from "react";
import {
  Comment,
  Fields,
  PRIORITIES,
  Priority,
  newId,
  statusClass,
} from "@/lib/initiatives";

// Textarea that grows with its content, so it never needs scrolling.
export function AutoGrow({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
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
      rows={1}
      className="autogrow"
      value={value}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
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
  return (
    <select
      className={`status status-${statusClass(value)}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
    >
      {options.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

export function Meta({
  priority,
  assignee,
  sprint,
  onChange,
}: {
  priority: Priority;
  assignee: string;
  sprint: string;
  onChange: (p: Partial<Fields>) => void;
}) {
  return (
    <div className="meta">
      <label className="field">
        <span className="field-label">Priority</span>
        <select
          value={priority}
          onChange={(e) => onChange({ priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">Assignee</span>
        <input
          value={assignee}
          placeholder="Unassigned"
          onChange={(e) => onChange({ assignee: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="field-label">Sprint</span>
        <input
          value={sprint}
          placeholder="None"
          onChange={(e) => onChange({ sprint: e.target.value })}
        />
      </label>
    </div>
  );
}

// Dialog for editing a title. The title is never edited in place.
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

export function Comments({
  comments,
  onChange,
}: {
  comments: Comment[];
  onChange: (c: Comment[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onChange([...comments, { id: newId(), text, at: new Date().toISOString() }]);
    setDraft("");
  }

  return (
    <div>
      <h3 className="block-title">
        Comments <span className="count">{comments.length}</span>
      </h3>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div className="comment-head">
                <span className="comment-time">
                  {new Date(c.at).toLocaleString()}
                </span>
                <button
                  type="button"
                  className="ghost"
                  aria-label="Delete comment"
                  onClick={() => onChange(comments.filter((x) => x.id !== c.id))}
                >
                  ×
                </button>
              </div>
              <div className="comment-text">{c.text}</div>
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
