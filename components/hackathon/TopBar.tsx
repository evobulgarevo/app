"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { ago } from "@/lib/hackathon/format";
import type { Activity } from "@/lib/hackathon/types";
import type { Me } from "@/lib/hackathon/useMe";
import SignIn from "./SignIn";

// The bar along the top of every page: search in the middle, activity and
// the account on the right.
export default function TopBar({ me }: { me: Me }) {
  const router = useRouter();
  const path = usePathname() ?? "";
  const [q, setQ] = useState("");

  // On the builds page the box shows the current search.
  useEffect(() => {
    const read = () =>
      setQ(new URLSearchParams(window.location.search).get("q") ?? "");
    if (path.startsWith(`${BASE}/builds`)) read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [path]);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    const url = term
      ? `${BASE}/builds?q=${encodeURIComponent(term)}`
      : `${BASE}/builds`;
    if (path.startsWith(`${BASE}/builds`)) {
      window.history.pushState(window.history.state, "", url);
      window.dispatchEvent(new Event("hx-search"));
    } else {
      router.push(url);
    }
  }

  return (
    <div className="hx-topbar">
      <form className="hx-topsearch" role="search" onSubmit={search}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search builds and builders"
          aria-label="Search builds"
        />
        <kbd className="hx-kbd" aria-hidden>
          /
        </kbd>
      </form>
      <div className="hx-topbar-end">
        {me.loading ? null : me.signedIn ? (
          <>
            <Bell />
            <Link
              href={`${BASE}/u/${me.id}`}
              className="hx-topbar-me"
              title="Your profile"
            >
              <span className="hx-avatar">
                {me.name.slice(0, 1).toUpperCase()}
              </span>
            </Link>
          </>
        ) : (
          <SignIn small label="Sign in" />
        )}
      </div>
      <SlashToFocus />
    </div>
  );
}

// "/" jumps to the search box, as on most sites with search.
function SlashToFocus() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      )
        return;
      const box = document.querySelector<HTMLInputElement>(
        ".hx-topsearch input",
      );
      if (!box) return;
      e.preventDefault();
      box.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}

const KIND_TEXT: Record<Activity["kind"], string> = {
  vote: "voted for",
  comment: "commented on",
  interest: "would pay $1 for",
  pump: "max-pumped",
  paid: "paid $1 for",
};

function Bell() {
  const [items, setItems] = useState<Activity[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("hx_activity")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    setItems((data ?? []) as Activity[]);
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 60_000);
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) =>
      box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter((a) => !a.read_at).length;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      await supabase.rpc("hx_mark_activity_read");
      // Keep the dots for this look; they clear next time.
      window.setTimeout(
        () =>
          setItems((xs) =>
            xs.map((a) => ({
              ...a,
              read_at: a.read_at ?? new Date().toISOString(),
            })),
          ),
        4000,
      );
    }
  }

  return (
    <div className="hx-bell" ref={box}>
      <button
        type="button"
        className="hx-icon-btn"
        aria-label={unread ? `Activity, ${unread} new` : "Activity"}
        aria-expanded={open}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z" />
          <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="hx-bell-count">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && (
        <div className="hx-bell-panel" role="dialog" aria-label="Activity">
          <div className="hx-bell-head">
            <strong>Activity</strong>
            <span className="muted small">
              Votes, comments and demand on your builds
            </span>
          </div>
          {items.length === 0 ? (
            <p className="hx-bell-empty muted small">
              Nothing yet. When people vote for, comment on or say they would
              use your builds, it shows up here.
            </p>
          ) : (
            <ul className="hx-bell-list">
              {items.map((a) => (
                <li key={a.id} className={a.read_at ? "" : "is-new"}>
                  <Link
                    href={
                      a.build_id ? `${BASE}/b/${a.build_id}` : `${BASE}/builds`
                    }
                    onClick={() => setOpen(false)}
                  >
                    <span className={`hx-bell-icon k-${a.kind}`} aria-hidden>
                      {a.kind === "vote"
                        ? "▲"
                        : a.kind === "comment"
                          ? "“"
                          : a.kind === "pump"
                            ? "🔥"
                            : a.kind === "paid"
                              ? "$"
                              : "✓"}
                    </span>
                    <span className="grow">
                      <span>
                        <b>{a.actor_name}</b> {KIND_TEXT[a.kind]}{" "}
                        <em>{a.build_title ?? "your build"}</em>
                      </span>
                      {a.body && a.kind !== "pump" && (
                        <span className="hx-bell-quote">{a.body}</span>
                      )}
                      <span className="hx-bell-time">{ago(a.created_at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
