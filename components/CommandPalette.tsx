"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Hit = { id: string; key: string; title: string; kind: string; href: string; tone?: "client" | "internal" };

const PAGES: Hit[] = [
  { id: "p-home", key: "", title: "Home", kind: "Go to", href: "/product-one/activity" },
  { id: "p-req", key: "", title: "Requests", kind: "Go to", href: "/product-one/requests" },
  { id: "p-ini", key: "", title: "Initiatives", kind: "Go to", href: "/product-one/work" },
  { id: "p-spr", key: "", title: "Sprints", kind: "Go to", href: "/product-one/sprints" },
  { id: "p-board", key: "", title: "Sprint board", kind: "Go to", href: "/product-one/sprints?view=board" },
  { id: "p-road", key: "", title: "Roadmap", kind: "Go to", href: "/product-one/roadmap" },
  { id: "p-docs", key: "", title: "Docs", kind: "Go to", href: "/product-one/docs" },
  { id: "p-client", key: "", title: "Client view", kind: "Go to", href: "/product-one/portal" },
];

const KIND = { initiative: "Initiative", issue: "Task", subtask: "Subtask" } as Record<string, string>;

function typingInField(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

// Ctrl/⌘ K or "/" anywhere: find any initiative, task, request or doc and jump to it.
export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState<Hit[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typingInField(e.target) && !document.querySelector(".overlay")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("boffo:search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("boffo:search", onOpen);
    };
  }, []);

  // Load a fresh index each time it opens; titles only, so it is quick.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
    window.setTimeout(() => input.current?.focus(), 10);
    let active = true;
    Promise.all([
      supabase.from("work_items").select("id, key, title, type"),
      supabase.from("requests").select("id, key, title, origin"),
      supabase.from("docs").select("id, title, initiative_id"),
    ]).then(([w, r, d]) => {
      if (!active) return;
      const hits: Hit[] = [
        ...(r.data ?? []).map((x) => ({
          id: x.id,
          key: x.key,
          title: x.title,
          kind: x.origin === "client" ? "Client request" : "Internal request",
          href: `/product-one/requests?id=${x.id}`,
          tone: (x.origin === "client" ? "client" : "internal") as Hit["tone"],
        })),
        ...(w.data ?? []).map((x) => ({ id: x.id, key: x.key, title: x.title, kind: KIND[x.type] ?? "Item", href: `/product-one/work?item=${x.id}` })),
        ...(d.data ?? []).map((x) => ({ id: x.id, key: "", title: x.title || "Untitled", kind: "Doc", href: `/product-one/docs?page=${x.id}` })),
      ];
      setAll(hits);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGES;
    const score = (h: Hit) => {
      const k = h.key.toLowerCase();
      const t = h.title.toLowerCase();
      if (k && k === q) return 0;
      if (k && k.startsWith(q)) return 1;
      if (t.startsWith(q)) return 2;
      if (t.split(/\s+/).some((w) => w.startsWith(q))) return 3;
      if (t.includes(q) || k.includes(q)) return 4;
      return 9;
    };
    return [...PAGES, ...all]
      .map((h) => ({ h, s: score(h) }))
      .filter((x) => x.s < 9)
      .sort((a, b) => a.s - b.s)
      .slice(0, 30)
      .map((x) => x.h);
  }, [query, all]);

  useEffect(() => {
    list.current?.querySelector(`[data-i="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  function go(h: Hit | undefined) {
    if (!h) return;
    setOpen(false);
    router.push(h.href);
  }

  if (!open) return null;

  return (
    <div className="overlay palette-backdrop" onMouseDown={() => setOpen(false)}>
      <div className="palette" role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={input}
            value={query}
            placeholder="Search initiatives, tasks, requests and docs"
            aria-label="Search"
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[index]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-list" ref={list} role="listbox">
          {results.map((h, i) => (
            <li key={h.id}>
              <button
                type="button"
                data-i={i}
                role="option"
                aria-selected={i === index}
                className={`palette-item ${i === index ? "active" : ""}`}
                onMouseMove={() => setIndex(i)}
                onClick={() => go(h)}
              >
                {h.key && <span className="key">{h.key}</span>}
                <span className="palette-title">{h.title}</span>
                <span className={`palette-kind ${h.tone ? `text-${h.tone}` : ""}`}>{h.kind}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="palette-empty">Nothing matches “{query}”.</li>}
        </ul>
        <div className="palette-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>Enter</kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}
