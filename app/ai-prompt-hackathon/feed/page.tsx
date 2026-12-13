"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import type { FeedSort } from "@/lib/hackathon/useBuilds";

const TABS: { key: FeedSort; label: string }[] = [
  { key: "top", label: "Top" },
  { key: "new", label: "New" },
  { key: "mine", label: "Mine" },
];

export default function Feed() {
  const me = useMe();
  const [tab, setTab] = useState<FeedSort>("top");

  // ?tab=mine opens a tab directly (the results screen links there).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "top" || t === "new" || t === "mine") setTab(t);
  }, []);

  function pick(t: FeedSort) {
    setTab(t);
    window.history.replaceState(window.history.state, "", t === "top" ? `${BASE}/feed` : `${BASE}/feed?tab=${t}`);
  }

  if (me.loading) return <main className="hx-page" />;

  return (
    <>
    <Header me={me} />
    <main className="hx-page">
      <section className="hx-pagehead hx-rise">
        <div className="hx-hero-bg" aria-hidden />
        <span className="hx-kicker">Feed · every finished game</span>
        <h1>
          Builds<span className="dim">.</span>
        </h1>
        <p className="hx-lead">Made in minutes, with a few prompts. Open one to try it, and vote for the best.</p>
      </section>

      <div className="hx-toolbar">
        <div className="hx-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => pick(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <Link href={BASE} className="btn btn-primary btn-small">
          Build something
        </Link>
      </div>

      {tab === "mine" && !me.signedIn ? (
        <div className="hx-empty">
          <p className="muted">Sign in to see your builds.</p>
          <SignIn label="Sign in with Google" />
        </div>
      ) : (
        <BuildGrid
          key={tab}
          sort={tab}
          pageSize={18}
          paged
          meId={me.signedIn ? me.id : null}
          empty={
            tab === "mine" ? (
              <p className="muted">
                You have no builds yet. <Link href={BASE}>Play a 3-minute game</Link> and it shows up here.
              </p>
            ) : (
              <p className="muted">No builds yet. Be the first.</p>
            )
          }
        />
      )}
      <Footer />
    </main>
    </>
  );
}
