"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count } from "@/lib/hackathon/format";
import { KIND_LABEL } from "@/lib/hackathon/types";

type BuildHit = {
  id: string;
  objective: string | null;
  display_name: string;
  objective_kind: string | null;
  likes: number;
};
type Person = { user_id: string; display_name: string; builds: number };
type Item =
  | { type: "search"; term: string }
  | { type: "build"; b: BuildHit }
  | { type: "person"; p: Person }
  | { type: "link"; label: string; href: string; hint: string };

const QUICK: { label: string; href: string; hint: string }[] = [
  {
    label: "Hackathons",
    href: `${BASE}/events`,
    hint: "Partner events with prizes",
  },
  { label: "Leaderboard", href: `${BASE}/leaderboard`, hint: "Top builders" },
  {
    label: "Upload a build",
    href: `${BASE}/upload`,
    hint: "Add your own work",
  },
];
const KINDS = ["landing", "app", "game", "website", "mockup"];

function Mark({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

// The top search: suggestions as you type (builds, builders), and trending
// builds plus shortcuts before you do. Arrow keys, Enter and Escape work.
export default function SearchBox() {
  const router = useRouter();
  const path = usePathname() ?? "";
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [builds, setBuilds] = useState<BuildHit[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [trending, setTrending] = useState<BuildHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const term = q.trim();
  const moved = useRef(false);

  // On the builds page the box shows the current search.
  useEffect(() => {
    const read = () =>
      setQ(new URLSearchParams(window.location.search).get("q") ?? "");
    if (path.startsWith(`${BASE}/builds`)) read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [path]);

  useEffect(() => setOpen(false), [path]);

  // Trending, fetched once, the first time the box opens.
  useEffect(() => {
    if (!open || trending) return;
    supabase
      .from("hx_builds")
      .select("id, objective, display_name, objective_kind, likes")
      .eq("hidden", false)
      .order("likes", { ascending: false })
      .limit(4)
      .then(({ data }) => setTrending((data ?? []) as BuildHit[]));
  }, [open, trending]);

  // Suggestions, debounced, newest request wins.
  useEffect(() => {
    if (term.length < 2) {
      setBuilds([]);
      setPeople([]);
      return;
    }
    let stop = false;
    setBusy(true);
    const safe = term.replace(/[,()%*\\:]/g, " ");
    const t = window.setTimeout(async () => {
      const [{ data: bs }, { data: ps }] = await Promise.all([
        supabase
          .from("hx_builds")
          .select("id, objective, display_name, objective_kind, likes")
          .eq("hidden", false)
          .or(`objective.ilike.%${safe}%,tagline.ilike.%${safe}%`)
          .order("likes", { ascending: false })
          .limit(5),
        supabase
          .from("hx_builds")
          .select("user_id, display_name")
          .eq("hidden", false)
          .ilike("display_name", `%${safe}%`)
          .limit(60),
      ]);
      if (stop) return;
      const byUser = new Map<string, Person>();
      for (const r of (ps ?? []) as {
        user_id: string;
        display_name: string;
      }[]) {
        const cur = byUser.get(r.user_id);
        if (cur) cur.builds += 1;
        else
          byUser.set(r.user_id, {
            user_id: r.user_id,
            display_name: r.display_name,
            builds: 1,
          });
      }
      setBuilds((bs ?? []) as BuildHit[]);
      setPeople(
        [...byUser.values()].sort((a, b) => b.builds - a.builds).slice(0, 4),
      );
      setBusy(false);
      setActive(0);
    }, 140);
    return () => {
      stop = true;
      window.clearTimeout(t);
    };
  }, [term]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const items: Item[] = useMemo(() => {
    if (term.length >= 2) {
      return [
        { type: "search", term } as Item,
        ...people.map((p) => ({ type: "person", p }) as Item),
        ...builds.map((b) => ({ type: "build", b }) as Item),
      ];
    }
    return [
      ...(trending ?? []).map((b) => ({ type: "build", b }) as Item),
      ...QUICK.map((l) => ({ type: "link", ...l }) as Item),
    ];
  }, [term, people, builds, trending]);

  function go(item: Item) {
    setOpen(false);
    input.current?.blur();
    if (item.type === "build") return router.push(`${BASE}/b/${item.b.id}`);
    if (item.type === "person")
      return router.push(`${BASE}/u/${item.p.user_id}`);
    if (item.type === "link") return router.push(item.href);
    submit(item.term);
  }

  function submit(value: string) {
    const v = value.trim();
    const url = v
      ? `${BASE}/builds?q=${encodeURIComponent(v)}`
      : `${BASE}/builds`;
    setOpen(false);
    if (path.startsWith(`${BASE}/builds`)) {
      window.history.pushState(window.history.state, "", url);
      window.dispatchEvent(new Event("hx-search"));
    } else router.push(url);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      input.current?.blur();
      return;
    }
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      moved.current = true;
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moved.current = true;
      setActive((a) => (a - 1 + items.length) % items.length);
    }
  }

  let idx = -1;
  const row = (item: Item, body: React.ReactNode, key: string) => {
    idx += 1;
    const i = idx;
    return (
      <li key={key} role="option" aria-selected={active === i}>
        <button
          type="button"
          className={`hx-sugg-item ${active === i ? "on" : ""}`}
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => go(item)}
        >
          {body}
        </button>
      </li>
    );
  };

  const typed = term.length >= 2;
  const searchItem = items.find((x) => x.type === "search");
  const personItems = items.filter(
    (x): x is Extract<Item, { type: "person" }> => x.type === "person",
  );
  const buildItems = items.filter(
    (x): x is Extract<Item, { type: "build" }> => x.type === "build",
  );
  const linkItems = items.filter(
    (x): x is Extract<Item, { type: "link" }> => x.type === "link",
  );

  return (
    <div className={`hx-search ${open ? "is-open" : ""}`} ref={box}>
      <form
        className="hx-topsearch"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const it = items[active];
          if (open && it && (typed || moved.current)) go(it);
          else submit(q);
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          ref={input}
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
            moved.current = false;
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Search builds and builders"
          aria-label="Search builds and builders"
          aria-expanded={open}
          aria-controls="hx-sugg"
          role="combobox"
          autoComplete="off"
        />
        {busy && typed ? (
          <span className="hx-search-spin" aria-hidden />
        ) : (
          <kbd className="hx-kbd" aria-hidden>
            /
          </kbd>
        )}
      </form>

      {open && (
        <div
          className="hx-sugg"
          id="hx-sugg"
          role="listbox"
          aria-label="Suggestions"
        >
          {typed ? (
            <>
              <ul>
                {searchItem &&
                  row(
                    searchItem,
                    <>
                      <span className="hx-sugg-icon">⌕</span>
                      <span className="hx-sugg-main">
                        Search for <strong>“{term}”</strong>
                      </span>
                      <span className="hx-sugg-hint">Enter ↵</span>
                    </>,
                    "search",
                  )}
              </ul>
              {personItems.length > 0 && (
                <>
                  <span className="hx-sugg-label">Builders</span>
                  <ul>
                    {personItems.map((it) =>
                      row(
                        it,
                        <>
                          <span className="hx-avatar">
                            {it.p.display_name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="hx-sugg-main">
                            <Mark text={it.p.display_name} term={term} />
                          </span>
                          <span className="hx-sugg-hint">
                            {it.p.builds}{" "}
                            {it.p.builds === 1 ? "build" : "builds"}
                          </span>
                        </>,
                        `p-${it.p.user_id}`,
                      ),
                    )}
                  </ul>
                </>
              )}
              {buildItems.length > 0 && (
                <>
                  <span className="hx-sugg-label">Builds</span>
                  <ul>
                    {buildItems.map((it) =>
                      row(
                        it,
                        <>
                          <span className="hx-sugg-kind">
                            {KIND_LABEL[it.b.objective_kind ?? ""] ?? "Build"}
                          </span>
                          <span className="hx-sugg-main">
                            <Mark
                              text={it.b.objective ?? "Untitled build"}
                              term={term}
                            />
                            <small>by {it.b.display_name}</small>
                          </span>
                          <span className="hx-sugg-hint">
                            ▲ {count(it.b.likes)}
                          </span>
                        </>,
                        `b-${it.b.id}`,
                      ),
                    )}
                  </ul>
                </>
              )}
              {!busy && !personItems.length && !buildItems.length && (
                <p className="hx-sugg-empty">
                  No builds or builders match yet. Press Enter to search
                  everything.
                </p>
              )}
            </>
          ) : (
            <>
              <span className="hx-sugg-label">Browse by kind</span>
              <div className="hx-sugg-chips">
                {KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpen(false);
                      router.push(`${BASE}/builds?kind=${k}`);
                    }}
                  >
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
              {buildItems.length > 0 && (
                <>
                  <span className="hx-sugg-label">Trending builds</span>
                  <ul>
                    {buildItems.map((it) =>
                      row(
                        it,
                        <>
                          <span className="hx-sugg-kind">
                            {KIND_LABEL[it.b.objective_kind ?? ""] ?? "Build"}
                          </span>
                          <span className="hx-sugg-main">
                            {it.b.objective ?? "Untitled build"}
                            <small>by {it.b.display_name}</small>
                          </span>
                          <span className="hx-sugg-hint">
                            ▲ {count(it.b.likes)}
                          </span>
                        </>,
                        `t-${it.b.id}`,
                      ),
                    )}
                  </ul>
                </>
              )}
              <span className="hx-sugg-label">Go to</span>
              <ul>
                {linkItems.map((it) =>
                  row(
                    it,
                    <>
                      <span className="hx-sugg-icon">→</span>
                      <span className="hx-sugg-main">{it.label}</span>
                      <span className="hx-sugg-hint">{it.hint}</span>
                    </>,
                    `l-${it.href}`,
                  ),
                )}
              </ul>
            </>
          )}
          <div className="hx-sugg-foot">
            <span>
              <kbd className="hx-kbd">↑</kbd>
              <kbd className="hx-kbd">↓</kbd> to move
            </span>
            <span>
              <kbd className="hx-kbd">↵</kbd> to open
            </span>
            <span>
              <kbd className="hx-kbd">esc</kbd> to close
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
