"use client";

import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import type { FeedSort } from "@/lib/hackathon/useBuilds";

const SORTS: { key: FeedSort; label: string }[] = [
  { key: "top", label: "Top" },
  { key: "new", label: "New" },
  { key: "mine", label: "Mine" },
];

// The kinds of build, like a video site's topic chips.
const KINDS: { key: string; label: string }[] = [
  { key: "", label: "All" },
  { key: "landing", label: "Landing pages" },
  { key: "website", label: "Websites" },
  { key: "app", label: "Web apps" },
  { key: "game", label: "Games" },
  { key: "mockup", label: "Mockups" },
];

type View = { sort: FeedSort; kind: string; q: string };

function readUrl(): View {
  const p = new URLSearchParams(window.location.search);
  const t = p.get("tab");
  return {
    sort: t === "new" || t === "mine" ? t : "top",
    kind: KINDS.some((k) => k.key === p.get("kind"))
      ? (p.get("kind") ?? "")
      : "",
    q: p.get("q") ?? "",
  };
}

function writeUrl(v: View) {
  const p = new URLSearchParams();
  if (v.sort !== "top") p.set("tab", v.sort);
  if (v.kind) p.set("kind", v.kind);
  if (v.q) p.set("q", v.q);
  const s = p.toString();
  window.history.replaceState(
    window.history.state,
    "",
    `${BASE}/builds${s ? `?${s}` : ""}`,
  );
}

// Everything built in a hackathon: browse by kind, search, open one, vote for the best.
export default function Builds() {
  const me = useMe();
  const [view, setView] = useState<View>({ sort: "top", kind: "", q: "" });

  useEffect(() => {
    const sync = () => setView(readUrl());
    sync();
    window.addEventListener("hx-search", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hx-search", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  function change(next: Partial<View>) {
    const v = { ...view, ...next };
    setView(v);
    writeUrl(v);
  }

  const key = `${view.sort}|${view.kind}|${view.q}`;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-builds-page">
        <div className="hx-chips-bar">
          <div className="hx-chips" role="tablist" aria-label="Kind of build">
            {KINDS.map((k) => (
              <button
                key={k.key || "all"}
                type="button"
                role="tab"
                aria-selected={view.kind === k.key}
                onClick={() => change({ kind: k.key })}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="hx-tabs" role="tablist" aria-label="Sort">
            {SORTS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={view.sort === t.key}
                onClick={() => change({ sort: t.key })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {view.q && (
          <div className="hx-results-head">
            <span>
              Results for <strong>“{view.q}”</strong>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => change({ q: "" })}
            >
              Clear search ✕
            </button>
          </div>
        )}

        {me.loading && view.sort === "mine" ? null : view.sort === "mine" &&
          !me.signedIn ? (
          <div className="hx-empty">
            <p className="muted">Sign in to see your builds.</p>
            <SignIn label="Sign in with Google" />
          </div>
        ) : (
          <BuildGrid
            key={key}
            sort={view.sort}
            kind={view.kind || undefined}
            q={view.q || undefined}
            pageSize={24}
            paged
            meId={me.signedIn ? me.id : null}
            empty={
              view.q ? (
                <p className="muted">
                  Nothing matches “{view.q}”. Try another word.
                </p>
              ) : view.sort === "mine" ? (
                <p className="muted">
                  You have no builds yet. Play a hackathon and yours shows up
                  here.
                </p>
              ) : (
                <p className="muted">No builds here yet. Be the first.</p>
              )
            }
          />
        )}
        <Footer />
      </main>
    </>
  );
}
