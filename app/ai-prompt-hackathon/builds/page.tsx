"use client";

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

// Everything built in a hackathon: open one to try it, vote for the best.
export default function Builds() {
  const me = useMe();
  const [tab, setTab] = useState<FeedSort>("top");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "top" || t === "new" || t === "mine") setTab(t);
  }, []);

  function pick(t: FeedSort) {
    setTab(t);
    const path = `${BASE}/builds`;
    window.history.replaceState(window.history.state, "", t === "top" ? path : `${path}?tab=${t}`);
  }

  return (
    <>
      <Header me={me} />
      <main className="hx-page">
        <header className="hx-hub-head hx-rise">
          <span className="hx-kicker">Builds</span>
          <h1>What people built</h1>
          <p className="muted">Every build came out of a timed hackathon. Open one to try it, and vote for the best.</p>
        </header>

        <div className="hx-toolbar">
          <div className="hx-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => pick(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {me.loading ? null : tab === "mine" && !me.signedIn ? (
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
                <p className="muted">You have no builds yet. Play a hackathon and yours shows up here.</p>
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
