"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/* ---------- blocks ---------- */

export type BlockType = "p" | "h1" | "h2" | "h3" | "bullet" | "number" | "todo" | "quote" | "callout" | "code" | "divider";

export type Block = { id: string; type: BlockType; text: string; checked?: boolean };

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export function block(type: BlockType, text = "", checked?: boolean): Block {
  return { id: newId(), type, text, ...(type === "todo" ? { checked: !!checked } : {}) };
}

export const BLOCK_MENU: { type: BlockType; label: string; hint: string; icon: string; keys: string }[] = [
  { type: "p", label: "Text", hint: "Plain paragraph", icon: "¶", keys: "text paragraph" },
  { type: "h1", label: "Heading 1", hint: "Big section heading", icon: "H1", keys: "heading title h1" },
  { type: "h2", label: "Heading 2", hint: "Medium heading", icon: "H2", keys: "heading h2 subtitle" },
  { type: "h3", label: "Heading 3", hint: "Small heading", icon: "H3", keys: "heading h3" },
  { type: "bullet", label: "Bulleted list", hint: "A simple list", icon: "•", keys: "bullet list unordered" },
  { type: "number", label: "Numbered list", hint: "A list with numbers", icon: "1.", keys: "number list ordered" },
  { type: "todo", label: "To-do", hint: "Track things with a checkbox", icon: "☐", keys: "todo task checkbox check" },
  { type: "quote", label: "Quote", hint: "Capture a quote", icon: "❝", keys: "quote blockquote" },
  { type: "callout", label: "Callout", hint: "Make something stand out", icon: "💡", keys: "callout note info" },
  { type: "code", label: "Code", hint: "A block of code", icon: "</>", keys: "code snippet" },
  { type: "divider", label: "Divider", hint: "Separate sections", icon: "—", keys: "divider line separator hr" },
];

export const PLACEHOLDER: Record<BlockType, string> = {
  p: "Type '/' for commands",
  h1: "Heading 1",
  h2: "Heading 2",
  h3: "Heading 3",
  bullet: "List",
  number: "List",
  todo: "To-do",
  quote: "Quote",
  callout: "Write something worth noticing",
  code: "Code",
  divider: "",
};

/* ---------- templates ---------- */

export type Template = { key: string; label: string; icon: string; hint: string; title: string; blocks: () => Block[] };

export const TEMPLATES: Template[] = [
  {
    key: "prd",
    label: "PRD",
    icon: "📋",
    hint: "Problem, goals, requirements, metrics",
    title: "PRD: ",
    blocks: () => [
      block("callout", "One paragraph: what we are building, for whom, and why now."),
      block("h2", "Problem"),
      block("p", "What is broken or missing today? Who feels it, and how often?"),
      block("h2", "Goals"),
      block("bullet", "Goal 1"),
      block("bullet", "Goal 2"),
      block("h2", "Non-goals"),
      block("bullet", "What we are deliberately not doing"),
      block("h2", "Users and use cases"),
      block("number", "As a …, I want …, so that …"),
      block("h2", "Requirements"),
      block("todo", "Must have: …"),
      block("todo", "Should have: …"),
      block("todo", "Nice to have: …"),
      block("h2", "Success metrics"),
      block("bullet", "Metric, current value → target"),
      block("h2", "Open questions"),
      block("bullet", "…"),
      block("h2", "Timeline"),
      block("p", "Planned quarter and sprints."),
    ],
  },
  {
    key: "spec",
    label: "Technical spec",
    icon: "🛠️",
    hint: "Approach, data, risks, rollout",
    title: "Spec: ",
    blocks: () => [
      block("h2", "Context"),
      block("p", "Link to the PRD and summarize the need."),
      block("h2", "Approach"),
      block("p", "How it works, end to end."),
      block("h2", "Data and APIs"),
      block("code", "-- tables, endpoints, payloads"),
      block("h2", "Risks and mitigations"),
      block("bullet", "Risk → mitigation"),
      block("h2", "Rollout"),
      block("todo", "Behind a flag"),
      block("todo", "Internal test"),
      block("todo", "Release to clients"),
    ],
  },
  {
    key: "meeting",
    label: "Meeting notes",
    icon: "🗓️",
    hint: "Agenda, notes, action items",
    title: "Meeting: ",
    blocks: () => [
      block("p", `Date: ${new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`),
      block("p", "Attendees: "),
      block("h2", "Agenda"),
      block("number", ""),
      block("h2", "Notes"),
      block("bullet", ""),
      block("h2", "Action items"),
      block("todo", ""),
    ],
  },
  {
    key: "decision",
    label: "Decision record",
    icon: "⚖️",
    hint: "Options, decision, consequences",
    title: "Decision: ",
    blocks: () => [
      block("callout", "Status: proposed"),
      block("h2", "Context"),
      block("p", ""),
      block("h2", "Options"),
      block("number", "Option A: pros, cons"),
      block("number", "Option B: pros, cons"),
      block("h2", "Decision"),
      block("p", ""),
      block("h2", "Consequences"),
      block("bullet", ""),
    ],
  },
];

/* ---------- pages ---------- */

export type DocMeta = {
  id: string;
  parent_id: string | null;
  title: string;
  icon: string;
  position: number;
  initiative_id: string | null;
  updated_at: string;
};

export type Doc = DocMeta & {
  content: Block[];
  created_at: string;
  editor: { name: string; email: string } | null;
};

const META = "id, parent_id, title, icon, position, initiative_id, updated_at";

export function useDocs() {
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from("docs").select(META).order("position", { ascending: true });
    if (err) setError(err.message);
    setDocs((data ?? []) as DocMeta[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    // The assistant announces changes so the page shows them at once.
    const reload = () => load();
    window.addEventListener("boffo:changed", reload);
    return () => window.removeEventListener("boffo:changed", reload);
  }, [load]);

  async function create(fields: { title?: string; content?: Block[]; initiative_id?: string | null; position?: number }) {
    const { data, error: err } = await supabase
      .from("docs")
      .insert({ parent_id: null, title: "", icon: "", content: [], ...fields })
      .select(META)
      .single();
    if (err) {
      setError(err.message);
      return null;
    }
    setDocs((prev) => [...prev, data as DocMeta]);
    return (data as DocMeta).id;
  }

  // Keeps the sidebar in step while you type; the page saves the content.
  function patchMeta(id: string, patch: Partial<DocMeta>) {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  async function remove(id: string) {
    const { error: err } = await supabase.from("docs").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  return { docs, loaded, error, create, patchMeta, remove, reload: load };
}

export async function loadDoc(id: string): Promise<Doc | null> {
  const { data } = await supabase
    .from("docs")
    .select(`${META}, content, created_at, editor:profiles!docs_updated_by_fkey(name, email)`)
    .eq("id", id)
    .maybeSingle();
  if (data) return data as unknown as Doc;
  // Fall back without the editor's name.
  const { data: plain } = await supabase.from("docs").select(`${META}, content, created_at`).eq("id", id).maybeSingle();
  return plain ? ({ ...(plain as object), editor: null } as Doc) : null;
}

export async function saveDoc(id: string, patch: Partial<Pick<Doc, "title" | "icon" | "content" | "initiative_id" | "parent_id">>) {
  const { error } = await supabase.from("docs").update(patch).eq("id", id);
  return error?.message ?? "";
}

// Docs linked to one initiative, for its page.
export function useDocsFor(initiativeId: string) {
  const [docs, setDocs] = useState<DocMeta[]>([]);
  useEffect(() => {
    let active = true;
    supabase
      .from("docs")
      .select(META)
      .eq("initiative_id", initiativeId)
      .order("position", { ascending: true })
      .then(({ data }) => {
        if (active) setDocs((data ?? []) as DocMeta[]);
      });
    return () => {
      active = false;
    };
  }, [initiativeId]);
  return docs;
}
