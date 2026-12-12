"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Priority = "Critical" | "High" | "Medium" | "Low";
export const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

export type ItemType = "epic" | "issue" | "subtask";
export const TYPE_LABEL: Record<ItemType, string> = {
  epic: "Epic",
  issue: "Issue",
  subtask: "Subtask",
};

export const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];
export const MAX_COLUMNS = 7;

export const REQUEST_STATUSES = [
  "Submitted",
  "Under review",
  "Planned",
  "In progress",
  "Done",
  "Declined",
];

export type WorkItem = {
  id: string;
  key: string;
  type: ItemType;
  parent_id: string | null;
  title: string;
  description: string;
  public_summary: string;
  status: string;
  priority: Priority;
  assignee: string;
  sprint: string;
  quarter: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

export type DocKind = "prd" | "note" | "doc";
export const DOC_LABEL: Record<DocKind, string> = { prd: "PRD", note: "Note", doc: "Doc" };

export type Doc = {
  id: string;
  kind: DocKind;
  title: string;
  body: string;
  work_item_id: string | null;
  created_at: string;
  updated_at: string;
};

export function statusClass(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

// Quarters for planning: last year through two years ahead, e.g. "2026-Q3".
export function quarterOptions(): string[] {
  const year = new Date().getFullYear();
  const out: string[] = [];
  for (let y = year - 1; y <= year + 2; y++) {
    for (let q = 1; q <= 4; q++) out.push(`${y}-Q${q}`);
  }
  return out;
}

export function quarterLabel(q: string) {
  return q ? q.replace("-", " ") : "Unscheduled";
}

export function byKey(a: { key: string }, b: { key: string }) {
  return a.key.localeCompare(b.key, undefined, { numeric: true });
}

// Everything the team works on: epics, issues, and subtasks.
export function useWork() {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [columns, setColumns] = useState<string[]>(DEFAULT_COLUMNS);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [{ data, error: err }, { data: setting }] = await Promise.all([
      supabase.from("work_items").select("*").order("created_at", { ascending: true }),
      supabase.from("app_settings").select("value").eq("key", "workflow_columns").maybeSingle(),
    ]);
    if (err) setError(err.message);
    setItems((data ?? []) as WorkItem[]);
    if (Array.isArray(setting?.value)) setColumns(setting.value as string[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Optimistic change, then save. On failure, reload from the server.
  async function update(id: string, patch: Partial<WorkItem>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    const { error: err } = await supabase.from("work_items").update(patch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  async function create(type: ItemType, title: string, parentId: string | null = null, quarter = "") {
    const { data, error: err } = await supabase
      .from("work_items")
      .insert({ type, title, parent_id: parentId, quarter, status: columns[0] })
      .select("id")
      .single();
    if (err) setError(err.message);
    await load();
    return (data?.id as string | undefined) ?? null;
  }

  async function remove(id: string) {
    const { error: err } = await supabase.from("work_items").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  async function saveColumns(next: string[]) {
    setColumns(next);
    const { error: err } = await supabase
      .from("app_settings")
      .upsert({ key: "workflow_columns", value: next });
    if (err) setError(err.message);
  }

  return { items, columns, loaded, error, update, create, remove, saveColumns, reload: load };
}

/* ---------- documents: PRDs, notes, docs ---------- */

export function useDocs() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("documents")
      .select("*")
      .order("updated_at", { ascending: false });
    if (err) setError(err.message);
    setDocs((data ?? []) as Doc[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(kind: DocKind, title: string, workItemId: string | null = null) {
    const { data, error: err } = await supabase
      .from("documents")
      .insert({ kind, title, work_item_id: workItemId })
      .select("id")
      .single();
    if (err) setError(err.message);
    await load();
    return (data?.id as string | undefined) ?? null;
  }

  async function update(id: string, patch: Partial<Doc>) {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    const { error: err } = await supabase.from("documents").update(patch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  async function remove(id: string) {
    const { error: err } = await supabase.from("documents").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  return { docs, loaded, error, create, update, remove, reload: load };
}

/* ---------- activity feed ---------- */

export type ActivityEntry = {
  kind: "work" | "doc" | "request";
  id: string;
  key: string;
  title: string;
  detail: string;
  at: string;
};

export function activity(items: WorkItem[], docs: Doc[], requests: RequestRow[]): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const i of items) {
    const parent = i.parent_id ? byId.get(i.parent_id) : undefined;
    out.push({
      kind: "work",
      id: i.id,
      key: i.key,
      title: i.title,
      detail: `${TYPE_LABEL[i.type]}${parent ? ` of ${parent.key}` : ""} · ${i.status} · ${i.priority}`,
      at: i.updated_at,
    });
  }
  for (const d of docs) {
    out.push({
      kind: "doc",
      id: d.id,
      key: DOC_LABEL[d.kind],
      title: d.title,
      detail: `Updated ${new Date(d.updated_at).toLocaleDateString()}`,
      at: d.updated_at,
    });
  }
  for (const r of requests) {
    out.push({
      kind: "request",
      id: r.id,
      key: r.key,
      title: r.title,
      detail: `Request · ${r.status}`,
      at: r.updated_at,
    });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/* ---------- requests (internal triage) ---------- */

export type RequestRow = {
  id: string;
  key: string;
  title: string;
  description: string;
  status: string;
  public_update: string;
  internal_notes: string;
  initiative_id: string | null;
  created_at: string;
  updated_at: string;
  profiles: { name: string; email: string } | null;
};

export function useRequests() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("requests")
      .select("*, profiles(name, email)")
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    setRows((data ?? []) as unknown as RequestRow[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("requests-page")
      .on("postgres_changes", { event: "*", schema: "public", table: "requests" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  async function update(id: string, patch: Partial<RequestRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { profiles: _ignored, ...dbPatch } = patch;
    const { error: err } = await supabase.from("requests").update(dbPatch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  return { rows, loaded, error, update };
}

/* ---------- requester view ---------- */

export type PortalTask = { key: string; title: string; status: string };

export type PortalPlan = {
  key: string;
  title: string;
  summary: string;
  status: string;
  quarter: string;
  done: number;
  total: number;
  tasks: PortalTask[];
} | null;

export type PortalRequest = {
  id: string;
  key: string;
  title: string;
  description: string;
  status: string;
  public_update: string;
  planned_quarter: string;
  created_at: string;
  updated_at: string;
  plan: PortalPlan;
};

export function usePortalRequests() {
  const [rows, setRows] = useState<PortalRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc("portal_list_requests");
    if (err) setError(err.message);
    setRows((data ?? []) as PortalRequest[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { rows, loaded, error };
}

export async function submitRequest(title: string, description: string) {
  return supabase.from("requests").insert({ title, description });
}
