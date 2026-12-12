"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Priority = "Critical" | "High" | "Medium" | "Low";
export const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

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

export type Sub = {
  id: string;
  initiative_id: string;
  key: string;
  title: string;
  internal_notes: string;
  status: string;
  priority: Priority;
  assignee: string;
  sprint: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

export type Initiative = {
  id: string;
  key: string;
  title: string;
  internal_notes: string;
  public_summary: string;
  status: string;
  priority: Priority;
  assignee: string;
  sprint: string;
  quarter: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  sub_initiatives: Sub[];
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

// Internal board: initiatives, sub-initiatives, and workflow columns.
// Every query is limited by row-level security to internal users.
export function useBoard() {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [columns, setColumns] = useState<string[]>(DEFAULT_COLUMNS);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [{ data: rows, error: err }, { data: setting }] = await Promise.all([
      supabase
        .from("initiatives")
        .select("*, sub_initiatives(*)")
        .order("created_at", { ascending: true }),
      supabase.from("app_settings").select("value").eq("key", "workflow_columns").maybeSingle(),
    ]);
    if (err) setError(err.message);
    setInitiatives((rows ?? []) as Initiative[]);
    if (Array.isArray(setting?.value)) setColumns(setting.value as string[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Optimistic local change, then save. On failure, reload from the server.
  async function updateInitiative(id: string, patch: Partial<Initiative>) {
    setInitiatives((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    const { error: err } = await supabase.from("initiatives").update(patch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  async function updateSub(id: string, patch: Partial<Sub>) {
    setInitiatives((prev) =>
      prev.map((i) => ({
        ...i,
        sub_initiatives: i.sub_initiatives.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }))
    );
    const { error: err } = await supabase.from("sub_initiatives").update(patch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  async function createInitiative(title: string, quarter = "") {
    const { data, error: err } = await supabase
      .from("initiatives")
      .insert({ title, quarter, status: columns[0] })
      .select("id")
      .single();
    if (err) setError(err.message);
    await load();
    return (data?.id as string | undefined) ?? null;
  }

  async function deleteInitiative(id: string) {
    const { error: err } = await supabase.from("initiatives").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  async function createSub(initiativeId: string, title: string) {
    const { error: err } = await supabase
      .from("sub_initiatives")
      .insert({ initiative_id: initiativeId, title, status: columns[0] });
    if (err) setError(err.message);
    await load();
  }

  async function deleteSub(id: string) {
    const { error: err } = await supabase.from("sub_initiatives").delete().eq("id", id);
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

  return {
    initiatives,
    columns,
    loaded,
    error,
    updateInitiative,
    updateSub,
    createInitiative,
    deleteInitiative,
    createSub,
    deleteSub,
    saveColumns,
  };
}

/* ---------- feed ---------- */

export type FeedEntry = {
  kind: "Initiative" | "Sub-initiative";
  id: string;
  key: string;
  title: string;
  status: string;
  priority: Priority;
  assignee: string;
  parentKey: string | null;
  at: string;
};

export function feedEntries(initiatives: Initiative[]): FeedEntry[] {
  const out: FeedEntry[] = [];
  for (const i of initiatives) {
    out.push({
      kind: "Initiative",
      id: i.id,
      key: i.key,
      title: i.title,
      status: i.status,
      priority: i.priority,
      assignee: i.assignee,
      parentKey: null,
      at: i.updated_at,
    });
    for (const s of i.sub_initiatives) {
      out.push({
        kind: "Sub-initiative",
        id: s.id,
        key: s.key,
        title: s.title,
        status: s.status,
        priority: s.priority,
        assignee: s.assignee,
        parentKey: i.key,
        at: s.updated_at,
      });
    }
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
  }, [load]);

  async function updateRequest(id: string, patch: Partial<RequestRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { profiles: _ignored, ...dbPatch } = patch;
    const { error: err } = await supabase.from("requests").update(dbPatch).eq("id", id);
    if (err) {
      setError(err.message);
      load();
    }
  }

  return { rows, loaded, error, updateRequest };
}

/* ---------- requester view (external) ---------- */

export type PortalTask = { key: string; title: string; status: string };

export type PortalInitiative = {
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
  created_at: string;
  updated_at: string;
  initiative: PortalInitiative;
};

// Only the signed-in user's own requests, with public progress only.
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

  return { rows, loaded, error, reload: load };
}

export async function submitRequest(title: string, description: string) {
  return supabase.from("requests").insert({ title, description });
}
