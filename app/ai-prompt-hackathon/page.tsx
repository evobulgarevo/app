"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { CopyButton } from "@/components/hackathon/CopyButton";
import { useConfirm } from "@/components/hackathon/Confirm";
import { ModeArt } from "@/components/hackathon/Shapes";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import { CATEGORY_LABEL, type Category } from "@/lib/hackathon/types";
import { errorText, promptsLabel } from "@/lib/hackathon/format";
import { LESSONS } from "@/lib/hackathon/academy";
import { promptOfTheDay } from "@/lib/hackathon/prompts";

// Play: the hub. Pick a game mode, see what others built, learn on the side.
const QUICK_SECONDS = 180;
const QUICK_PLAYERS = 2;
const QUICK_PROMPTS = [1, 3];

const PROMPT_CHOICES = [1, 2, 3, 5, 10];
const MINUTE_CHOICES = [1, 2, 3, 5, 10, 15, 20, 30, 60];
const CATEGORIES: Category[] = ["any", "website", "app", "mockup", "game", "landing"];

export default function Play() {
  const me = useMe();
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [prompts, setPrompts] = useState(3);
  const [custom, setCustom] = useState(false);
  const [pick, setPick] = useState(() => promptOfTheDay());
  const [dialog, ask] = useConfirm();

  const [cPrompts, setCPrompts] = useState(3);
  const [cMinutes, setCMinutes] = useState(5);
  const [cPlayers, setCPlayers] = useState(4);
  const [cCategory, setCCategory] = useState<Category>("any");

  // Avoid a server/client mismatch around midnight: settle the daily pick on the client.
  useEffect(() => setPick(promptOfTheDay()), []);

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
    const ok = await ask({
      title: "Leave your game?",
      body: "You can't go back to it. In a practice game nothing is saved; in a multiplayer game your build won't be voted on.",
      confirm: "Leave game",
      cancel: "Stay",
      danger: true,
    });
    if (!ok) return;
    setBusy("leave");
    setError("");
    const { error: err } = await supabase.rpc("hx_leave", { p_id: activeId });
    setBusy("");
    if (err) setError(errorText(err));
    loadActive();
  }

  const locked = !!busy || !!activeId;
  const lesson = LESSONS[0];

  if (me.loading) return <main className="hx-page" />;

  return (
    <>
      <Header me={me} />
      <main className="hx-page">
        <div className="hx-hub">
          <div className="hx-hub-main">
            <header className="hx-hub-head hx-rise">
              <span className="hx-kicker">Play</span>
              <h1>Start a hackathon</h1>
              <p className="muted">
                Every game gets a random challenge. Prompt AI to build it before the clock runs out, then the builds
                go to a vote.
              </p>
            </header>

            {activeId && (
              <div className="hx-banner">
                <span>
                  <span className="hx-live-dot">Live</span> You have a hackathon in progress.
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

            {me.signedIn ? (
              <div className="hx-hub-play hx-rise hx-rise-2">
                <div className="hx-modes-head">
                  <span className="hx-kicker">Quick games · 3 min</span>
                  <div className="hx-seg" role="group" aria-label="Prompts">
                    {QUICK_PROMPTS.map((n) => (
                      <button key={n} type="button" aria-pressed={prompts === n} onClick={() => setPrompts(n)}>
                        {promptsLabel(n)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="hx-modes">
                  <div className="hx-mode-card">
                    <div className="hx-mode-visual">
                      <ModeArt mode="solo" />
                    </div>
                    <span className="hx-mode-tag">Solo · practice</span>
                    <strong>Solo</strong>
                    <span className="muted">Just you and a random challenge. Starts now.</span>
                    <button type="button" className="btn btn-primary" disabled={locked} onClick={solo}>
                      {busy === "solo" ? "Starting…" : "Build solo →"}
                    </button>
                  </div>
                  <div className="hx-mode-card">
                    <div className="hx-mode-visual">
                      <ModeArt mode="versus" />
                    </div>
                    <span className="hx-mode-tag">2 players · vote</span>
                    <strong>1v1</strong>
                    <span className="muted">Same challenge, one opponent, then a vote.</span>
                    <button type="button" className="btn btn-primary" disabled={locked} onClick={versus}>
                      {busy === "versus" ? "Finding a player…" : "Build 1v1 →"}
                    </button>
                  </div>
                  <div className="hx-mode-card">
                    <div className="hx-mode-visual">
                      <ModeArt mode="room" />
                    </div>
                    <span className="hx-mode-tag">2–20 players · invite</span>
                    <strong>Custom room</strong>
                    <span className="muted">Your rules. Invite up to 20 people with a link.</span>
                    <button
                      type="button"
                      className="btn btn-primary"
                      aria-expanded={custom}
                      disabled={!!activeId}
                      onClick={() => setCustom((c) => !c)}
                    >
                      {custom ? "Close ×" : "Custom game +"}
                    </button>
                  </div>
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
                            onClick={() => setCPlayers((n) => Math.max(2, n - 1))}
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
                          <span className="muted small">Starts when every seat is taken</span>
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
                          {busy === "create" ? "Creating…" : "Create room"}
                        </button>
                        <span className="muted small">
                          {promptsLabel(cPrompts)} · {cMinutes} min · {cPlayers} players. You get an invite link next.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                {error && <p className="hx-err">{error}</p>}
              </div>
            ) : (
              <div className="hx-solo hx-rise hx-rise-2">
                <p className="hx-signin-note">
                  Sign in to play solo, take on another player, or open a room for your friends.
                </p>
                <SignIn label="Sign in with Google to play" />
              </div>
            )}

            <section className="hx-hub-section">
              <div className="hx-hub-section-head">
                <h2>Latest builds</h2>
                <Link href={`${BASE}/builds`} className="btn btn-small">
                  All builds →
                </Link>
              </div>
              <BuildGrid
                sort="new"
                pageSize={6}
                meId={me.signedIn ? me.id : null}
                empty={<p className="muted">Nothing here yet. Finish a game and your build shows up here.</p>}
              />
            </section>
          </div>

          <aside className="hx-hub-side">
            <div className="hx-card-side">
              <span className="hx-kicker">How it works</span>
              <ol className="hx-steps-mini">
                <li>
                  <b>01</b> A random challenge with a twist.
                </li>
                <li>
                  <b>02</b> Prompt AI to build it. The clock stops while it builds.
                </li>
                <li>
                  <b>03</b> Everyone votes. Builds land in the feed.
                </li>
              </ol>
            </div>

            <Link href={`${BASE}/academy/${lesson.slug}`} className="hx-card-side hx-card-link">
              <span className="hx-kicker">Academy · lesson 1</span>
              <strong>{lesson.title}</strong>
              <span className="muted small">{lesson.summary}</span>
              <span className="hx-card-cta">Start learning →</span>
            </Link>

            <div className="hx-card-side">
              <span className="hx-kicker">Prompt of the day · {pick.kind}</span>
              <strong>{pick.title}</strong>
              <p className="hx-prompt-text">{pick.text}</p>
              <div className="hx-card-actions">
                <CopyButton text={pick.text} />
                <Link href={`${BASE}/prompts`} className="hx-card-cta">
                  Prompt library →
                </Link>
              </div>
            </div>
          </aside>
        </div>

        <Footer />
      </main>
      {dialog}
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
