"use client";

import { Fragment, ReactNode, useEffect, useState } from "react";
import { AutoGrow } from "@/components/ui";

/*
  Structured descriptions. Plain text with two simple rules:
    ## Heading   starts a section
    - item       is a bullet
  Shown formatted; click to edit as text. Empty ones offer a template.
*/

export type BriefKind = "initiative" | "task" | "subtask" | "request";

export const BRIEF_TEMPLATES: Record<BriefKind, string> = {
  initiative: `## Problem
What is broken or missing today, and who feels it.

## Goal
What changes for people when this ships.

## Solution
How we will solve it, in a few sentences.

## Scope
-

## Out of scope
-

## Requirements
-

## Success metrics
-

## Risks and open questions
- `,
  task: `## What
What will be built or changed.

## Why
The problem it solves and who it helps.

## Scope
-

## Out of scope
-

## Acceptance criteria
- `,
  subtask: `## What
The specific piece of work.

## Why
How it moves the task forward.

## Done when
- `,
  request: `## Problem
What is getting in the way today.

## Request
What should change.

## Scope
-

## Impact
Who it helps and how often.`,
};

const LABELS: Record<BriefKind, string> = {
  initiative: "Use the PRD template",
  task: "Use the task template",
  subtask: "Use the subtask template",
  request: "Use the request template",
};

// Turns the text into headings, paragraphs and lists.
export function BriefView({ text, className = "" }: { text: string; className?: string }) {
  const out: ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(<p key={`p${out.length}`}>{para.join("\n")}</p>);
    if (list.length)
      out.push(
        <ul key={`u${out.length}`}>
          {list.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>,
      );
    para = [];
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (/^#{1,3} /.test(line)) {
      flush();
      out.push(<h4 key={`h${out.length}`}>{line.replace(/^#{1,3} /, "")}</h4>);
    } else if (/^[-*] /.test(line)) {
      if (para.length) {
        const p = para;
        para = [];
        out.push(<p key={`p${out.length}`}>{p.join("\n")}</p>);
      }
      const item = line.slice(2).trim();
      if (item) list.push(item);
    } else if (!line.trim()) {
      flush();
    } else {
      if (list.length) flush();
      para.push(line);
    }
  }
  flush();
  return <div className={`brief ${className}`}>{out.map((n, i) => <Fragment key={i}>{n}</Fragment>)}</div>;
}

export function Brief({
  value,
  onSave,
  kind,
  className = "",
}: {
  value: string;
  onSave: (v: string) => void;
  kind: BriefKind;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  if (editing) {
    return (
      <div className="brief-edit">
        <AutoGrow
          autoFocus
          value={draft}
          placeholder="Write it up. Start a section with ## and a bullet with -"
          label="Description"
          className={`brief-input ${className}`}
          onChange={setDraft}
          onBlur={() => {
            setEditing(false);
            const v = draft.replace(/\n-\s*$/gm, "\n").trimEnd();
            if (v !== value) onSave(v);
          }}
        />
        <p className="brief-hint">## starts a section · - starts a bullet · click outside to save</p>
      </div>
    );
  }

  if (!value.trim()) {
    return (
      <div className="brief-empty">
        <button type="button" className="brief-add" onClick={() => setEditing(true)}>
          Add a description
        </button>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => {
            setDraft(BRIEF_TEMPLATES[kind]);
            setEditing(true);
          }}
        >
          {LABELS[kind]}
        </button>
      </div>
    );
  }

  return (
    <div
      className="brief-click"
      role="button"
      tabIndex={0}
      title="Click to edit"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) return;
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          setEditing(true);
        }
      }}
    >
      <BriefView text={value} className={className} />
    </div>
  );
}
