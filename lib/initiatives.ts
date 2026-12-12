"use client";

import { useEffect, useState } from "react";

export type Priority = "Critical" | "High" | "Medium" | "Low";
export const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

// Workflow columns. The first three are fixed; extra columns go before "Done".
export const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];
export const MAX_COLUMNS = 7;

export type Comment = { id: string; text: string; at: string };

export type Fields = {
  priority: Priority;
  assignee: string;
  sprint: string;
  comments: Comment[];
};

export type Sub = Fields & {
  id: string;
  key: string;
  name: string;
  status: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};

export type Initiative = Fields & {
  id: string;
  key: string;
  name: string;
  status: string;
  description: string;
  subSeq: number;
  subs: Sub[];
  createdAt: string;
  updatedAt: string;
};

export type Store = {
  initSeq: number;
  columns: string[];
  initiatives: Initiative[];
};

const STORAGE_KEY = "boffo-initiatives-v2";
const OLD_KEY = "boffo-initiatives-v1";

export const newId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export const nowIso = () => new Date().toISOString();

export const statusClass = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const keyNumber = (key: string) => {
  const m = /^INIT-(\d+)/.exec(key);
  return m ? parseInt(m[1], 10) : 0;
};

export function fieldsFrom(x: any): Fields {
  return {
    priority: PRIORITIES.includes(x.priority) ? x.priority : "Medium",
    assignee: x.assignee ?? "",
    sprint: x.sprint ?? "",
    comments: Array.isArray(x.comments) ? x.comments : [],
  };
}

// Normalise stored data. Older versions kept plain "tasks" (converted to
// sub-initiatives) and had no columns or timestamps.
export function normalize(raw: any): Store {
  const columns: string[] =
    Array.isArray(raw?.columns) && raw.columns.length >= 3
      ? raw.columns
          .filter((c: any) => typeof c === "string" && c.trim())
          .slice(0, MAX_COLUMNS)
      : [...DEFAULT_COLUMNS];

  const statusOf = (s: any) =>
    typeof s === "string" && columns.includes(s) ? s : columns[0];

  const list: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.initiatives)
    ? raw.initiatives
    : [];
  let seq = Array.isArray(raw) ? 0 : raw?.initSeq ?? 0;

  const initiatives: Initiative[] = list.map((item) => {
    const key: string = item.key ?? `INIT-${++seq}`;
    seq = Math.max(seq, keyNumber(key));

    const rawSubs: any[] = Array.isArray(item.subs)
      ? item.subs
      : Array.isArray(item.tasks)
      ? item.tasks.map((t: any) => ({
          id: t.id,
          name: t.title,
          status: t.done ? "Done" : "To do",
          description: "",
        }))
      : [];

    const subs: Sub[] = rawSubs.map((s, idx) => ({
      id: s.id ?? newId(),
      key: s.key ?? `${key}.${idx + 1}`,
      name: s.name ?? "",
      status: statusOf(s.status),
      description: s.description ?? "",
      createdAt: s.createdAt ?? "",
      updatedAt: s.updatedAt ?? s.createdAt ?? "",
      ...fieldsFrom(s),
    }));

    const created: string = item.createdAt ?? "";
    return {
      id: item.id ?? newId(),
      key,
      name: item.name ?? "",
      status: statusOf(item.status),
      description: item.description ?? "",
      subSeq: Math.max(item.subSeq ?? 0, subs.length),
      subs,
      createdAt: created,
      updatedAt: item.updatedAt ?? created,
      ...fieldsFrom(item),
    };
  });

  return { initSeq: seq, columns, initiatives };
}

function loadStore(): Store {
  try {
    const v2 = localStorage.getItem(STORAGE_KEY);
    if (v2) return normalize(JSON.parse(v2));
    const v1 = localStorage.getItem(OLD_KEY);
    if (v1) return normalize(JSON.parse(v1));
  } catch {
    // Corrupt data: start empty.
  }
  return normalize(null);
}

// Loads the shared store from this browser and saves every change back.
export function useInitiativeStore() {
  const [store, setStore] = useState<Store>(() => normalize(null));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStore(loadStore());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }, [store, loaded]);

  return { store, setStore, loaded };
}

/* ---------- pure updates ---------- */

export function updateInit(
  s: Store,
  id: string,
  patch: Partial<Initiative>
): Store {
  return {
    ...s,
    initiatives: s.initiatives.map((i) =>
      i.id === id ? { ...i, ...patch, updatedAt: nowIso() } : i
    ),
  };
}

export function updateSub(
  s: Store,
  initId: string,
  subId: string,
  patch: Partial<Sub>
): Store {
  return {
    ...s,
    initiatives: s.initiatives.map((i) =>
      i.id !== initId
        ? i
        : {
            ...i,
            subs: i.subs.map((x) =>
              x.id === subId ? { ...x, ...patch, updatedAt: nowIso() } : x
            ),
          }
    ),
  };
}

// Adds a workflow column. New columns go just before "Done".
export function addColumn(s: Store, name: string): Store {
  if (s.columns.length >= MAX_COLUMNS) return s;
  const idx = s.columns.indexOf("Done");
  const columns = [...s.columns];
  if (idx === -1) columns.push(name);
  else columns.splice(idx, 0, name);
  return { ...s, columns };
}

// Removes an extra column. Its items move to the first column.
export function removeColumn(s: Store, name: string): Store {
  if (DEFAULT_COLUMNS.includes(name)) return s;
  const first = s.columns[0];
  const fix = (status: string) => (status === name ? first : status);
  return {
    ...s,
    columns: s.columns.filter((c) => c !== name),
    initiatives: s.initiatives.map((i) => ({
      ...i,
      status: fix(i.status),
      subs: i.subs.map((x) => ({ ...x, status: fix(x.status) })),
    })),
  };
}

/* ---------- feed ---------- */

export type FeedEntry = {
  kind: "Initiative" | "Sub-initiative";
  id: string;
  key: string;
  name: string;
  status: string;
  priority: Priority;
  assignee: string;
  parentKey: string | null;
  at: string;
};

// Every initiative and sub-initiative, newest first.
export function feedEntries(s: Store): FeedEntry[] {
  const entries: FeedEntry[] = [];
  for (const i of s.initiatives) {
    entries.push({
      kind: "Initiative",
      id: i.id,
      key: i.key,
      name: i.name,
      status: i.status,
      priority: i.priority,
      assignee: i.assignee,
      parentKey: null,
      at: i.updatedAt || i.createdAt,
    });
    for (const sub of i.subs) {
      entries.push({
        kind: "Sub-initiative",
        id: sub.id,
        key: sub.key,
        name: sub.name,
        status: sub.status,
        priority: sub.priority,
        assignee: sub.assignee,
        parentKey: i.key,
        at: sub.updatedAt || sub.createdAt,
      });
    }
  }
  return entries.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
}
