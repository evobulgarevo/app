"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import { CATEGORY_LABEL, type Category } from "@/lib/hackathon/types";
import { errorText, promptsLabel } from "@/lib/hackathon/format";
import type { FeedSort } from "@/lib/hackathon/useBuilds";

// The hackathon's home: start a game at the top, everything built below.
const QUICK_SECONDS = 180;
const QUICK_PLAYERS = 2;
const QUICK_PROMPTS = [1, 3];

const PROMPT_CHOICES = [1, 2, 3, 5, 10];
const MINUTE_CHOICES = [1, 2, 3, 5, 10, 15, 20, 30, 60];
const CATEGORIES: Category[] = ["any", "website", "app", "mockup", "game", "landing"];

const TABS: { key: FeedSort; label: string }[] = [
  { key: "top", label: "Top" },
  { key: "new", label: "New" },
  { key: "mine", label: "Mine" },
];

export default function Home() {
  const me = useMe();
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [prompts, setPrompts] = useState(3);
  const [custom, setCustom] = useState(false);
  const [tab, setTab] = useState<FeedSort>("top");

  const [cPrompts, setCPrompts] = useState(3);
  const [cMinutes, setCMinutes] = useState(5);
  const [cPlayers, setCPlayers] = useState(4);
  const [cCategory, setCCategory] = useState<Category>("any");

  // The game this player is still in, if any: it blocks starting another.
  const loadActive = useCallback(async () => {
    if (!me.signedIn) return;
    const { data } = await supabase.rpc("hx_my_active");
    setActiveId((data as string | null) ?? null);
  }, [me.signedIn]);

  useEffect(() => {
    loadActive();
    const t = window.setInterval(loadActive, 15000);
    return () => window.clearInterval(t);
  }, [loadActive]);

  // ?tab=mine opens a tab directly (the results screen links there).
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "top" || t === "new" || t === "mine") setTab(t);
  }, []);

  function pick(t: FeedSort) {
    setTab(t);
    window.history.replaceState(window.history.state, "", t === "top" ? BASE : `${BASE}?tab=${t}`);
  }

  async function run(key: string, fn: () => Promise<string>) {
    setBusy(key);
    setError("");
    try {
      const id = await fn();
      router.push(`${BASE}/h/${id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy("");
    }
  }

  const rpcId = async (name: string, args: Record<string, unknown>) => {
    const { data, error: err } = await supabase.rpc(name, args);
    if (err) throw err;
    return data as string;
  };

  const solo = () =>
    run("solo", () =>
      rpcId("hx_create", {
        p_prompt_limit: prompts,
        p_time_limit_seconds: QUICK_SECONDS,
        p_max_players: 1,
        p_category: "any",
      }),
    );

  const versus = () =>
    run("versus", () =>
      rpcId("hx_quick_play", {
        p_prompt_limit: prompts,
        p_time_limit_seconds: QUICK_SECONDS,
        p_max_players: QUICK_PLAYERS,
      }),
    );

  const create = () =>
    run("create", () =>
      rpcId("hx_create", {
        p_prompt_limit: cPrompts,
        p_time_limit_seconds: cMinutes * 60,
        p_max_players: cPlayers,
        p_category: cCategory,
      }),
    );

  // Walk away from the game in progress, so a new one can start.
  async function leaveActive() {
    if (!activeId) return;
    if (!window.confirm("Leave your game in progress? You can't go back to it.")) return;
    setBusy("leave");
    setError("");
    const { error: err } = await supabase.rpc("hx_leave", { p_id: activeId });
    setBusy("");
    if (err) setError(errorText(err));
    loadActive();
  }

  const locked = !!busy || !!activeId;

  if (me.loading) return <main className="hx-page" />;

  return (
    <>
      <Header me={me} />
      <main className="hx-page">
        <section className="hx-hero2">
          <div className="hx-hero-bg" aria-hidden />
          <div className="hx-hero-copy hx-rise">
            {activeId && (
              <div className="hx-banner">
                <span>
                  <span className="hx-live-dot">Live</span> You have a game in progress.
                </span>
                <span className="hx-banner-actions">
                  <button type="button" className="btn btn-ghost btn-small" disabled={!!busy} onClick={leaveActive}>
                    Leave it
                  </button>
                  <Link className="btn btn-primary btn-small" href={`${BASE}/h/${activeId}`}>
                    Back to it
                  </Link>
                </span>
              </div>
            )}
            <span className="hx-kicker">Prompt hackathon · by BOFFO_</span>
            <h1>
              Build something.
              <span className="dim">In 3 minutes.</span>
            </h1>
            <p className="hx-lead">
              A random challenge, a few prompts and a clock. Everything built lands in the feed below, and everyone
              votes.
            </p>

            {me.signedIn ? (
              <div className="hx-start">
                <div className="hx-start-head">
                  <span className="hx-kicker">3 min ·</span>
                  <div className="hx-seg" role="group" aria-label="Prompts">
                    {QUICK_PROMPTS.map((n) => (
                      <button key={n} type="button" aria-pressed={prompts === n} onClick={() => setPrompts(n)}>
                        {promptsLabel(n)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="hx-keys hx-keys-3">
                  <button type="button" className="hx-key" disabled={locked} onClick={solo}>
                    <span className="hx-key-label">{busy === "solo" ? "Starting…" : "Build solo"}</span>
                    <span className="hx-key-sub">Just you · starts now</span>
                    <span className="hx-key-go" aria-hidden>
                      →
                    </span>
                  </button>
                  <button type="button" className="hx-key" disabled={locked} onClick={versus}>
                    <span className="hx-key-label">{busy === "versus" ? "Finding…" : "Build 1v1"}</span>
                    <span className="hx-key-sub">Against the next player</span>
                    <span className="hx-key-go" aria-hidden>
                      →
                    </span>
                  </button>
                  <button
                    type="button"
                    className="hx-key"
                    aria-expanded={custom}
                    disabled={!!activeId}
                    onClick={() => setCustom((c) => !c)}
                  >
                    <span className="hx-key-label">Custom game</span>
                    <span className="hx-key-sub">Your rules · share it</span>
                    <span className="hx-key-go" aria-hidden>
                      {custom ? "×" : "+"}
                    </span>
                  </button>
                </div>

                {custom && !activeId && (
                  <div className="hx-custom-panel">
                    <div className="hx-form">
                      <Field label="Prompts each">
                        {PROMPT_CHOICES.map((n) => (
                          <button key={n} type="button" aria-pressed={cPrompts === n} onClick={() => setCPrompts(n)}>
                            {n}
                          </button>
                        ))}
                      </Field>
                      <Field label="Time limit">
                        {MINUTE_CHOICES.map((n) => (
                          <button key={n} type="button" aria-pressed={cMinutes === n} onClick={() => setCMinutes(n)}>
                            {n}m
                          </button>
                        ))}
                      </Field>
                      <div className="hx-field">
                        <span>Players</span>
                        <div className="hx-stepper">
                          <button
                            type="button"
                            onClick={() => setCPlayers((n) => Math.max(1, n - 1))}
                            aria-label="Fewer players"
                          >
                            −
                          </button>
                          <strong>{cPlayers}</strong>
                          <button
                            type="button"
                            onClick={() => setCPlayers((n) => Math.min(20, n + 1))}
                            aria-label="More players"
                          >
                            +
                          </button>
                          <span className="muted small">
                            {cPlayers === 1 ? "Solo: starts right away" : "Starts when the game is full"}
                          </span>
                        </div>
                      </div>
                      <Field label="Challenge">
                        {CATEGORIES.map((c) => (
                          <button key={c} type="button" aria-pressed={cCategory === c} onClick={() => setCCategory(c)}>
                            {CATEGORY_LABEL[c]}
                          </button>
                        ))}
                      </Field>
                      <div className="hx-form-foot">
                        <button type="button" className="btn btn-primary" disabled={locked} onClick={create}>
                          {busy === "create" ? "Creating…" : "Create game"}
                        </button>
                        <span className="muted small">
                          {promptsLabel(cPrompts)} · {cMinutes} min ·{" "}
                          {cPlayers === 1 ? "solo" : `${cPlayers} players, share the link to fill it`}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                {error && <p className="hx-err">{error}</p>}
              </div>
            ) : (
              <div className="hx-start">
                <div className="hx-cta-row">
                  <SignIn label="Sign in with Google to build" />
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="hx-feed">
          <div className="hx-toolbar">
            <div className="hx-toolbar-title">
              <h2>Builds</h2>
              <span className="muted small">Open one to try it. Vote for the best.</span>
            </div>
            <div className="hx-tabs" role="tablist">
              {TABS.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => pick(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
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
                  <p className="muted">You have no builds yet. Start a game above and it shows up here.</p>
                ) : (
                  <p className="muted">No builds yet. Be the first.</p>
                )
              }
            />
          )}
        </section>

        <Footer />
      </main>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="hx-field">
      <span>{label}</span>
      <div className="hx-seg hx-seg-wrap">{children}</div>
    </div>
  );
}
