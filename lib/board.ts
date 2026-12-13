"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/* ---------- vocabulary ---------- */

export type Priority = "Critical" | "High" | "Medium" | "Low";
export const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

// Work is a three-level tree: Initiative → Issue → Subtask.
export type ItemType = "initiative" | "issue" | "subtask";
export const TYPE_LABEL: Record<ItemType, string> = {
  initiative: "Initiative",
  issue: "Task",
  subtask: "Subtask",
};
export const CHILD_TYPE: Record<ItemType, ItemType | null> = {
  initiative: "issue",
  issue: "subtask",
  subtask: null,
};

export const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];
export const MAX_COLUMNS = 7;

// Story points: Fibonacci up to 8. Anything bigger should be split.
export const POINTS = [1, 2, 3, 5, 8];

export const REQUEST_STATUSES = ["Submitted", "Under review", "Planned", "In progress", "Done", "Declined"];

/* ---------- types ---------- */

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
  sprint_id: string | null;
  quarter: string;
  is_public: boolean;
  points: number | null;
  rank: number | null; // initiative priority, lower comes first
  created_at: string;
  updated_at: string;
};

// Initiatives in priority order; ones never ranked go last.
export function byRank(a: WorkItem, b: WorkItem) {
  const ra = a.rank ?? Number.MAX_SAFE_INTEGER;
  const rb = b.rank ?? Number.MAX_SAFE_INTEGER;
  return ra - rb || byKey(a, b);
}

export type Sprint = {
  id: string;
  name: string;
  starts_on: string; // YYYY-MM-DD
  ends_on: string;
  created_at: string;
};

export type RequestRow = {
  id: string;
  key: string;
  title: string;
  description: string;
  status: string;
  public_update: string;
  internal_notes: string;
  initiative_id: string | null;
  sprint_id: string | null;
  origin: "client" | "internal";
  points: number | null;
  quarter: string; // roadmap quarter, "" when not planned
  rank: number | null; // roadmap priority, shared with initiatives
  created_at: string;
  updated_at: string;
  profiles: { name: string; email: string; role: string } | null;
};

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
  planned_sprint: string;
  created_at: string;
  updated_at: string;
  plan: PortalPlan;
  timeline: { at: string; message: string }[];
};

/* ---------- helpers ---------- */

export function statusClass(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

// Quarters for planning: last year through two years ahead, e.g. "2026-Q3".
export function quarterOptions(): string[] {
  const year = new Date().getFullYear();
  const out: string[] = [];
  for (let y = year - 1; y <= year + 2; y++) for (let q = 1; q <= 4; q++) out.push(`${y}-Q${q}`);
  return out;
}

export function quarterLabel(q: string) {
  return q ? q.replace("-", " ") : "Unscheduled";
}

// This quarter and the next few, as "2026-Q4".
export function nextQuarters(n: number) {
  const d = new Date();
  let y = d.getFullYear();
  let q = Math.floor(d.getMonth() / 3) + 1;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${y}-Q${q}`);
    q += 1;
    if (q > 4) {
      q = 1;
      y += 1;
    }
  }
  return out;
}

// Quarters can be given a name of their own (for example "2026 Q4 · Launch").
// Saved for the whole team; an empty name goes back to the default.
export function useQuarterNames() {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "quarter_names")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value && typeof data.value === "object") setNames(data.value as Record<string, string>);
      });
  }, []);
  const label = (q: string) => (q && names[q]) || quarterLabel(q);
  async function rename(q: string, name: string) {
    const next = { ...names };
    const clean = name.trim();
    if (!clean || clean === quarterLabel(q)) delete next[q];
    else next[q] = clean;
    setNames(next);
    await supabase.from("app_settings").upsert({ key: "quarter_names", value: next });
  }
  return { names, label, rename };
}

export function byKey(a: { key: string }, b: { key: string }) {
  return a.key.localeCompare(b.key, undefined, { numeric: true });
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function isoDay(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromIso(s: string) {
  return new Date(`${s}T00:00:00`);
}

const SHORT = { month: "short", day: "numeric" } as const;

export function sprintRange(s: Sprint) {
  const a = fromIso(s.starts_on).toLocaleDateString(undefined, SHORT);
  const b = fromIso(s.ends_on).toLocaleDateString(undefined, SHORT);
  return `${a} – ${b}`;
}

export function sprintLabel(s: Sprint) {
  return `${s.name} · ${sprintRange(s)}`;
}

// The sprint whose dates include today, if any.
export function currentSprint(sprints: Sprint[]): Sprint | undefined {
  const today = isoDay(new Date());
  return sprints.find((s) => s.starts_on <= today && today <= s.ends_on);
}

function thisMonday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// The next two-week sprint: it starts the day after the last one ends,
// and never earlier than this week's Monday.
export function nextSprint(sprints: Sprint[]) {
  const last = sprints.reduce((m, s) => (s.ends_on > m ? s.ends_on : m), "");
  let start = thisMonday();
  if (last) {
    const after = fromIso(last);
    after.setDate(after.getDate() + 1);
    if (after > start) start = after;
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 13);
  return { name: `Sprint ${sprints.length + 1}`, starts_on: isoDay(start), ends_on: isoDay(end) };
}

export function isCurrent(s: Sprint | undefined) {
  if (!s) return false;
  const today = isoDay(new Date());
  return s.starts_on <= today && today <= s.ends_on;
}

// Only the next two sprints are planned: the one running now (or starting
// next) and the one after it.
export function upcomingSprints(sprints: Sprint[], count = 2): Sprint[] {
  const today = isoDay(new Date());
  return sprints
    .filter((s) => s.ends_on >= today)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
    .slice(0, count);
}

// Friendly names for the two planned sprints.
export function laneName(s: Sprint, index: number, first: Sprint | undefined) {
  if (isCurrent(s)) return "This sprint";
  if (index === 2) return isCurrent(first) ? "Following sprint" : "Third sprint";
  if (index === 0) return "Next sprint";
  return isCurrent(first) ? "Next sprint" : "Sprint after";
}

// Click-to-advance status: To do → In progress → … → Done → To do.
export function nextStatus(status: string, columns: string[]) {
  const i = columns.indexOf(status);
  return columns[(i + 1) % columns.length] ?? columns[0];
}

/* ---------- work (initiatives, issues, subtasks) ---------- */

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
    // The assistant announces changes so the page shows them at once.
    const reload = () => load();
    window.addEventListener("boffo:changed", reload);
    return () => window.removeEventListener("boffo:changed", reload);
  }, [load]);

  // Show the change at once; if saving fails, reload the real state.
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
      .insert({
        type,
        title,
        parent_id: parentId,
        quarter,
        status: columns[0],
        // New initiatives go to the bottom of the priority list.
        ...(type === "initiative" ? { rank: Math.max(0, ...items.filter((i) => i.type === "initiative").map((i) => i.rank ?? 0)) + 1000 } : {}),
      })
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
    const { error: err } = await supabase.from("app_settings").upsert({ key: "workflow_columns", value: next });
    if (err) setError(err.message);
  }

  return { items, columns, loaded, error, update, create, remove, saveColumns, reload: load };
}

/* ---------- sprints ---------- */

export function useSprints() {
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from("sprints").select("*").order("starts_on", { ascending: true });
    if (err) setError(err.message);
    setSprints((data ?? []) as Sprint[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    // The assistant announces changes so the page shows them at once.
    const reload = () => load();
    window.addEventListener("boffo:changed", reload);
    return () => window.removeEventListener("boffo:changed", reload);
  }, [load]);

  async function create() {
    const next = nextSprint(sprints);
    const { data, error: err } = await supabase.from("sprints").insert(next).select("id").single();
    if (err) setError(err.message);
    await load();
    return (data?.id as string | undefined) ?? null;
  }

  async function remove(id: string) {
    const { error: err } = await supabase.from("sprints").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  return { sprints, loaded, error, create, remove };
}

/* ---------- requests (internal triage) ---------- */

export function useRequests() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from("requests")
      .select("*, profiles(name, email, role)")
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    setRows((data ?? []) as unknown as RequestRow[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const reload = () => load();
    window.addEventListener("boffo:changed", reload);
    return () => window.removeEventListener("boffo:changed", reload);
  }, [load]);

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

  // A request logged by the team itself.
  async function create(title: string) {
    const { data, error: err } = await supabase.from("requests").insert({ title, origin: "internal" }).select("id").single();
    if (err) setError(err.message);
    await load();
    return (data?.id as string | undefined) ?? null;
  }

  async function remove(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    const { error: err } = await supabase.from("requests").delete().eq("id", id);
    if (err) setError(err.message);
    await load();
  }

  return { rows, loaded, error, update, create, remove };
}

/* ---------- requester view ---------- */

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

  // Refresh every 30 seconds and when the window regains focus, so updates from the team appear.
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  return { rows, loaded, error };
}

export async function submitRequest(title: string, description: string) {
  return supabase.from("requests").insert({ title, description });
}

/* ---------- story points roll up: subtasks → task → initiative ---------- */

// The sum of a task's estimated subtasks, or null if none are estimated.
export function subtaskPoints(taskId: string, items: WorkItem[]): number | null {
  const subs = items.filter((i) => i.parent_id === taskId && i.points);
  return subs.length ? subs.reduce((n, s) => n + (s.points ?? 0), 0) : null;
}

// A task's size: its subtasks when they are estimated, otherwise its own estimate.
export function taskPoints(task: WorkItem, items: WorkItem[]): number | null {
  return subtaskPoints(task.id, items) ?? task.points;
}

// What one item adds to a sprint total, without counting anything twice.
export function leafPoints(item: WorkItem, items: WorkItem[]): number {
  if (item.type === "issue" && subtaskPoints(item.id, items) !== null) return 0;
  return item.points ?? 0;
}

// An initiative's size and how much of it is done.
export function initiativePoints(initiativeId: string, items: WorkItem[]) {
  let total = 0;
  let done = 0;
  for (const t of items) {
    if (t.type !== "issue" || t.parent_id !== initiativeId) continue;
    const subs = items.filter((s) => s.parent_id === t.id && s.points);
    if (subs.length) {
      for (const s of subs) {
        total += s.points ?? 0;
        if (s.status === "Done" || t.status === "Done") done += s.points ?? 0;
      }
    } else if (t.points) {
      total += t.points;
      if (t.status === "Done") done += t.points;
    }
  }
  return { total, done };
}
