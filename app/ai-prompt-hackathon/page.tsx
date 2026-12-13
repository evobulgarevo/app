"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer, SectionHead } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import { CATEGORY_LABEL, type Category, type Hackathon, type Player } from "@/lib/hackathon/types";
import { errorText, minutesLabel, promptsLabel } from "@/lib/hackathon/format";

// The main game: a 3-minute build, alone or against one other player.
const QUICK_SECONDS = 180;
const QUICK_PLAYERS = 2;
const QUICK_PROMPTS = [1, 3];

const PROMPT_CHOICES = [1, 2, 3, 5, 10];
const MINUTE_CHOICES = [1, 2, 3, 5, 10, 15, 20, 30, 60];
const CATEGORIES: Category[] = ["any", "website", "app", "mockup", "game", "landing"];

type Room = Hackathon & { players: Player[] };

export default function Lobby() {
  const me = useMe();
  const router = useRouter();
  const [open, setOpen] = useState<Room[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [prompts, setPrompts] = useState(3);
  const [custom, setCustom] = useState(false);

  const [cPrompts, setCPrompts] = useState(3);
  const [cMinutes, setCMinutes] = useState(5);
  const [cPlayers, setCPlayers] = useState(4);
  const [cCategory, setCCategory] = useState<Category>("any");

  // Games waiting for players (practice never waits).
  const load = useCallback(async () => {
    const since = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
    const { data: hs } = await supabase
      .from("hx_hackathons")
      .select("*")
      .eq("status", "waiting")
      .gt("max_players", 1)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20);
    const list = (hs ?? []) as Hackathon[];
    const ids = list.map((h) => h.id);
    const { data: ps } = ids.length
      ? await supabase.from("hx_players").select("*").in("hackathon_id", ids)
      : { data: [] };
    const byRoom = new Map<string, Player[]>();
    for (const p of (ps ?? []) as Player[]) {
      byRoom.set(p.hackathon_id, [...(byRoom.get(p.hackathon_id) ?? []), p]);
    }
    setOpen(list.map((h) => ({ ...h, players: byRoom.get(h.id) ?? [] })));
    const { data: act } = await supabase.rpc("hx_my_active");
    setActiveId((act as string | null) ?? null);
  }, []);

  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (!me.signedIn) return;
    load();
    const refresh = () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(load, 300);
    };
    const ch = supabase
      .channel("hx-lobby")
      .on("postgres_changes", { event: "*", schema: "public", table: "hx_hackathons" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "hx_players" }, refresh)
      .subscribe();
    const poll = window.setInterval(load, 15000);
    return () => {
      supabase.removeChannel(ch);
      window.clearInterval(poll);
    };
  }, [me.signedIn, load]);

  async function run(key: string, fn: () => Promise<string | null>) {
    setBusy(key);
    setError("");
    try {
      const id = await fn();
      if (id) router.push(`${BASE}/h/${id}`);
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

  const practice = () =>
    run("practice", () =>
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
    load();
  }

  const join = (id: string) =>
    run(`j-${id}`, async () => {
      const { error: err } = await supabase.rpc("hx_join", { p_id: id });
      if (err) throw err;
      return id;
    });

  const waiting = open.some(
    (r) =>
      r.prompt_limit === prompts &&
      r.time_limit_seconds === QUICK_SECONDS &&
      r.max_players === QUICK_PLAYERS &&
      r.category === "any" &&
      !r.players.some((p) => p.user_id === me.id),
  );
  const others = open.filter((r) => !r.players.some((p) => p.user_id === me.id));
  const locked = !!busy || !!activeId;

  if (me.loading) return <main className="hx-page" />;

  return (
    <>
      <Header me={me} />
      <main className="hx-page">
        <section className="hx-hero2">
          <div className="hx-hero-bg" aria-hidden />
          <div className="hx-watermark" aria-hidden>
            HACKATHON
          </div>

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
              A random challenge, a few prompts and a clock. Prompt AI to build it, then put it in the feed for everyone
              to vote on.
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
                <div className="hx-keys">
                  <button type="button" className="hx-key" disabled={locked} onClick={practice}>
                    <span className="hx-key-label">{busy === "practice" ? "Starting…" : "Practice"}</span>
                    <span className="hx-key-sub">Solo · starts right away</span>
                    <span className="hx-key-go" aria-hidden>
                      →
                    </span>
                  </button>
                  <button type="button" className="hx-key" disabled={locked} onClick={versus}>
                    <span className="hx-key-label">{busy === "versus" ? "Finding…" : "Play someone"}</span>
                    <span className="hx-key-sub">{waiting ? "1 vs 1 · player waiting" : "1 vs 1 · next player"}</span>
                    <span className="hx-key-go" aria-hidden>
                      →
                    </span>
                  </button>
                </div>
                {error && <p className="hx-err">{error}</p>}
              </div>
            ) : (
              <div className="hx-start">
                <div className="hx-cta-row">
                  <SignIn />
                  <Link href={`${BASE}/feed`} className="btn btn-big">
                    See the builds
                  </Link>
                </div>
                <ul className="hx-facts">
                  <li>
                    <strong>01</strong> Random challenge
                  </li>
                  <li>
                    <strong>02</strong> 1 or 3 prompts
                  </li>
                  <li>
                    <strong>03</strong> Public vote
                  </li>
                </ul>
              </div>
            )}
          </div>

        </section>

        {me.signedIn && (
          <section className="hx-section2 hx-rise hx-rise-3">
            <SectionHead index="02" label="Play" title="Open games and custom games" />
            <div className="hx-split">
              <div className="hx-panel">
                <div className="hx-panel-head">
                  <div>
                    <span className="hx-panel-kicker">Join</span>
                    <h3>Open games</h3>
                  </div>
                  <span className="hx-count">{others.length} open</span>
                </div>
                {others.length === 0 ? (
                  <p className="muted hx-panel-empty">
                    No open games right now. Set up a custom game and share the link, or press <em>Play someone</em>.
                  </p>
                ) : (
                  <ul className="hx-rows">
                    {others.slice(0, 5).map((r) => (
                      <li key={r.id}>
                        <span className="grow">
                          <strong>
                            {promptsLabel(r.prompt_limit)} · {minutesLabel(r.time_limit_seconds)}
                          </strong>
                          <span className="hx-row-meta">
                            {CATEGORY_LABEL[r.category]} · {r.players.length}/{r.max_players} players
                          </span>
                        </span>
                        <button type="button" className="btn btn-primary btn-small" disabled={locked} onClick={() => join(r.id)}>
                          {busy === `j-${r.id}` ? "Joining…" : "Join"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="hx-panel">
                <div className="hx-panel-head">
                  <div>
                    <span className="hx-panel-kicker">Create</span>
                    <h3>Custom game</h3>
                  </div>
                </div>
                {!custom ? (
                  <>
                    <p className="muted hx-panel-empty">
                      Pick the prompts, the time limit, the players and the kind of challenge, then share the link.
                    </p>
                    <div className="hx-panel-foot">
                      <button type="button" className="btn btn-primary" onClick={() => setCustom(true)}>
                        Set up a game
                      </button>
                      <span className="muted small">1 to 20 players</span>
                    </div>
                  </>
                ) : (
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
                        {promptsLabel(cPrompts)} · {cMinutes} min · {cPlayers === 1 ? "solo" : `${cPlayers} players`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="hx-section2">
          <SectionHead
            index={me.signedIn ? "03" : "02"}
            label="Feed"
            title="Latest builds"
            action={
              <Link href={`${BASE}/feed`} className="btn btn-small">
                See all builds →
              </Link>
            }
          />
          <BuildGrid
            sort="new"
            pageSize={6}
            meId={me.signedIn ? me.id : null}
            empty={<p className="muted">Nothing here yet. Finish a game and your build shows up here.</p>}
          />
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
