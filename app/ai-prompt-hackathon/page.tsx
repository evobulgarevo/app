"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/lib/hackathon/useMe";
import { BASE } from "@/lib/hackathon/base";
import { roomPath } from "@/lib/hackathon/links";
import { CATEGORY_LABEL, KIND_LABEL, type Category, type Hackathon, type Player } from "@/lib/hackathon/types";
import { errorText, minutesLabel, paceName, promptsLabel } from "@/lib/hackathon/format";

// Quick play, chess style: pick a pace and get paired into the next open room.
const QUICK: { prompts: number; minutes: number[] }[] = [
  { prompts: 1, minutes: [1, 2, 3] },
  { prompts: 3, minutes: [3, 5] },
  { prompts: 5, minutes: [10, 15] },
  { prompts: 10, minutes: [20, 30] },
];

// Solo practice: starts straight away, no other players, no vote.
const PRACTICE: { prompts: number; minutes: number }[] = [
  { prompts: 1, minutes: 3 },
  { prompts: 3, minutes: 5 },
  { prompts: 5, minutes: 10 },
  { prompts: 10, minutes: 20 },
];

const PROMPT_CHOICES = [1, 2, 3, 5, 10];
const MINUTE_CHOICES = [1, 2, 3, 5, 10, 15, 20, 30, 60];
const CATEGORIES: Category[] = ["any", "website", "app", "mockup", "game", "landing"];

type Room = Hackathon & { players: Player[] };

export default function Lobby() {
  const me = useMe();
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [size, setSize] = useState(4);

  const [cPrompts, setCPrompts] = useState(3);
  const [cMinutes, setCMinutes] = useState(5);
  const [cPlayers, setCPlayers] = useState(4);
  const [cCategory, setCCategory] = useState<Category>("any");

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString();
    const { data: hs } = await supabase
      .from("hx_hackathons")
      .select("*")
      .in("status", ["waiting", "live", "voting", "finished"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(60);
    const list = (hs ?? []) as Hackathon[];
    const ids = list.map((h) => h.id);
    const { data: ps } = ids.length
      ? await supabase.from("hx_players").select("*").in("hackathon_id", ids)
      : { data: [] };
    const byRoom = new Map<string, Player[]>();
    for (const p of (ps ?? []) as Player[]) {
      byRoom.set(p.hackathon_id, [...(byRoom.get(p.hackathon_id) ?? []), p]);
    }
    setRooms(list.map((h) => ({ ...h, players: byRoom.get(h.id) ?? [] })));
    const { data: act } = await supabase.rpc("hx_my_active");
    setActiveId((act as string | null) ?? null);
  }, []);

  // Live lobby: refresh shortly after any room or seat changes.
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
    } finally {
      setBusy("");
    }
  }

  const quick = (prompts: number, minutes: number) =>
    run(`q-${prompts}-${minutes}`, async () => {
      const { data, error: err } = await supabase.rpc("hx_quick_play", {
        p_prompt_limit: prompts,
        p_time_limit_seconds: minutes * 60,
        p_max_players: size,
      });
      if (err) throw err;
      return data as string;
    });

  const create = () =>
    run("create", async () => {
      const { data, error: err } = await supabase.rpc("hx_create", {
        p_prompt_limit: cPrompts,
        p_time_limit_seconds: cMinutes * 60,
        p_max_players: cPlayers,
        p_category: cCategory,
      });
      if (err) throw err;
      return data as string;
    });

  const practice = (prompts: number, minutes: number) =>
    run(`p-${prompts}-${minutes}`, async () => {
      const { data, error: err } = await supabase.rpc("hx_create", {
        p_prompt_limit: prompts,
        p_time_limit_seconds: minutes * 60,
        p_max_players: 1,
        p_category: "any",
      });
      if (err) throw err;
      return data as string;
    });

  const join = (id: string) =>
    run(`j-${id}`, async () => {
      const { error: err } = await supabase.rpc("hx_join", { p_id: id });
      if (err) throw err;
      return id;
    });

  const shared = useMemo(() => rooms.filter((r) => r.max_players > 1), [rooms]);
  const open = useMemo(() => shared.filter((r) => r.status === "waiting"), [shared]);
  const live = useMemo(() => shared.filter((r) => r.status === "live" || r.status === "voting"), [shared]);
  const done = useMemo(() => shared.filter((r) => r.status === "finished").slice(0, 12), [shared]);
  const myPractice = useMemo(
    () =>
      rooms
        .filter((r) => r.max_players === 1 && r.status === "finished" && r.players.some((p) => p.user_id === me.id))
        .slice(0, 5),
    [rooms, me.id],
  );

  // Count waiting players per quick-play pace, so tiles show where people are.
  const waitingFor = (prompts: number, minutes: number) =>
    open
      .filter(
        (r) =>
          r.prompt_limit === prompts &&
          r.time_limit_seconds === minutes * 60 &&
          r.max_players === size &&
          r.category === "any",
      )
      .reduce((n, r) => n + r.players.length, 0);

  if (me.loading) return <main className="hx-page" />;

  return (
    <main className="hx-page">
      <Header me={me} />

      <section className="hx-hero">
        <h1>Every prompt counts.</h1>
        <p>
          Join a room, get a random objective, and build it with AI before the clock runs out. A 1-prompt bullet
          round or a 10-prompt marathon: you choose how many prompts everyone gets. Then the players vote for the
          best build.
        </p>
        {!me.signedIn && <SignIn />}
      </section>

      {!me.signedIn && (
        <ol className="hx-how">
          <li>
            <strong>Pick a pace</strong>
            <span>Bullet (1 prompt), Blitz (3), Rapid (5) or Classic (10), with a time limit. Or create your own room.</span>
          </li>
          <li>
            <strong>Fill the room</strong>
            <span>The moment the last seat is taken, everyone gets the same random objective and the clock starts.</span>
          </li>
          <li>
            <strong>Prompt and build</strong>
            <span>Each prompt builds or changes your page with AI. Nobody sees anyone else&apos;s work until time is up.</span>
          </li>
          <li>
            <strong>Vote</strong>
            <span>Try every build, vote for the best one (not your own). Most votes wins.</span>
          </li>
        </ol>
      )}

      {me.signedIn && (
        <>
          {activeId && (
            <div className="hx-banner">
              <span>You are in a hackathon right now.</span>
              <Link className="btn btn-primary btn-small" href={`${BASE}/h/${activeId}`}>
                Back to your room
              </Link>
            </div>
          )}
          {error && <p className="hx-err hx-error">{error}</p>}

          <section className="hx-section">
            <div className="hx-section-head">
              <h2>Quick play</h2>
              <div className="hx-seg" role="group" aria-label="Room size">
                <span className="muted">Room size</span>
                {[2, 4, 8].map((n) => (
                  <button key={n} type="button" aria-pressed={size === n} onClick={() => setSize(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="hx-quick">
              {QUICK.map((row) => (
                <div key={row.prompts} className="hx-quick-row">
                  <div className="hx-quick-label">
                    <strong>{paceName(row.prompts)}</strong>
                    <span className="muted">{promptsLabel(row.prompts)}</span>
                  </div>
                  {row.minutes.map((m) => {
                    const waiting = waitingFor(row.prompts, m);
                    return (
                      <button
                        key={m}
                        type="button"
                        className="hx-tile"
                        disabled={!!busy || !!activeId}
                        onClick={() => quick(row.prompts, m)}
                      >
                        <span className="hx-tile-main">
                          {row.prompts} · {m} min
                        </span>
                        <span className="hx-tile-sub">
                          {busy === `q-${row.prompts}-${m}`
                            ? "Finding a room…"
                            : waiting
                              ? `${waiting} waiting`
                              : "Start a room"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <section className="hx-section">
            <div className="hx-section-head">
              <h2>Solo practice</h2>
              <span className="muted small">Just you against the clock. Starts right away, no vote.</span>
            </div>
            <div className="hx-practice">
              {PRACTICE.map((p) => (
                <button
                  key={p.prompts}
                  type="button"
                  className="hx-tile"
                  disabled={!!busy || !!activeId}
                  onClick={() => practice(p.prompts, p.minutes)}
                >
                  <span className="hx-tile-main">
                    {p.prompts} · {p.minutes} min
                  </span>
                  <span className="hx-tile-sub">
                    {busy === `p-${p.prompts}-${p.minutes}` ? "Starting…" : `${paceName(p.prompts)} practice`}
                  </span>
                </button>
              ))}
            </div>
            {myPractice.length > 0 && (
              <ul className="hx-list hx-practice-list">
                {myPractice.map((r) => (
                  <li key={r.id} className="hx-room">
                    <div>
                      <div className="hx-room-title">{r.objective}</div>
                      <div className="muted small">
                        Your practice · {promptsLabel(r.prompt_limit)} · {minutesLabel(r.time_limit_seconds)}
                      </div>
                    </div>
                    <Link className="btn btn-small" href={roomPath(r)}>
                      See build
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="hx-columns">
            <section className="hx-section">
              <h2>Create your own</h2>
              <div className="hx-form">
                <label>
                  <span>Prompts per player</span>
                  <div className="hx-seg">
                    {PROMPT_CHOICES.map((n) => (
                      <button key={n} type="button" aria-pressed={cPrompts === n} onClick={() => setCPrompts(n)}>
                        {n}
                      </button>
                    ))}
                  </div>
                </label>
                <label>
                  <span>Time limit</span>
                  <div className="hx-seg seg-wrap">
                    {MINUTE_CHOICES.map((n) => (
                      <button key={n} type="button" aria-pressed={cMinutes === n} onClick={() => setCMinutes(n)}>
                        {n}m
                      </button>
                    ))}
                  </div>
                </label>
                <label>
                  <span>Players</span>
                  <div className="hx-stepper">
                    <button type="button" onClick={() => setCPlayers((n) => Math.max(1, n - 1))} aria-label="Fewer">
                      −
                    </button>
                    <strong>{cPlayers}</strong>
                    <button type="button" onClick={() => setCPlayers((n) => Math.min(20, n + 1))} aria-label="More">
                      +
                    </button>
                    <span className="muted">{cPlayers === 1 ? "solo practice: starts right away" : "starts when the room is full"}</span>
                  </div>
                </label>
                <label>
                  <span>Objective</span>
                  <div className="hx-seg seg-wrap">
                    {CATEGORIES.map((c) => (
                      <button key={c} type="button" aria-pressed={cCategory === c} onClick={() => setCCategory(c)}>
                        {CATEGORY_LABEL[c]}
                      </button>
                    ))}
                  </div>
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!!busy || !!activeId}
                  onClick={create}
                >
                  {busy === "create"
                    ? "Creating…"
                    : cPlayers === 1
                      ? `Start solo practice · ${promptsLabel(cPrompts)} · ${cMinutes} min`
                      : `Create ${paceName(cPrompts).toLowerCase()} hackathon · ${promptsLabel(cPrompts)} · ${cMinutes} min`}
                </button>
              </div>
            </section>

            <section className="hx-section">
              <h2>Open rooms</h2>
              {open.length === 0 ? (
                <p className="muted">No open rooms yet. Start one and invite people with the link.</p>
              ) : (
                <ul className="hx-list">
                  {open.map((r) => {
                    const mine = r.players.some((p) => p.user_id === me.id);
                    return (
                      <li key={r.id} className="hx-room">
                        <div>
                          <div className="hx-room-title">
                            {paceName(r.prompt_limit)} · {promptsLabel(r.prompt_limit)} ·{" "}
                            {minutesLabel(r.time_limit_seconds)}
                          </div>
                          <div className="muted small">
                            {CATEGORY_LABEL[r.category]} · room {r.code} · hosted by{" "}
                            {r.players.find((p) => p.user_id === r.creator_id)?.display_name ?? "someone"}
                          </div>
                        </div>
                        <div className="hx-room-right">
                          <Seats taken={r.players.length} total={r.max_players} />
                          {mine ? (
                            <Link className="btn btn-small" href={roomPath(r)}>
                              Open
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              disabled={!!busy || !!activeId}
                              onClick={() => join(r.id)}
                            >
                              {busy === `j-${r.id}` ? "Joining…" : "Join"}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="hx-columns">
            <section className="hx-section">
              <h2>Happening now</h2>
              {live.length === 0 ? (
                <p className="muted">Nothing running right now.</p>
              ) : (
                <ul className="hx-list">
                  {live.map((r) => (
                    <li key={r.id} className="hx-room">
                      <div>
                        <div className="hx-room-title">{r.objective}</div>
                        <div className="muted small">
                          {r.status === "voting" ? "Voting" : "Building"} · {r.players.length} players ·{" "}
                          {promptsLabel(r.prompt_limit)}
                        </div>
                      </div>
                      <Link className="btn btn-small" href={roomPath(r)}>
                        Watch
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="hx-section">
              <h2>Recent results</h2>
              {done.length === 0 ? (
                <p className="muted">No finished hackathons yet.</p>
              ) : (
                <ul className="hx-list">
                  {done.map((r) => {
                    const winner = r.players.find((p) => p.place === 1);
                    return (
                      <li key={r.id} className="hx-room">
                        <div>
                          <div className="hx-room-title">{r.objective}</div>
                          <div className="muted small">
                            {KIND_LABEL[r.objective_kind ?? ""] ?? ""} ·{" "}
                            {winner ? `won by ${winner.display_name}` : "no winner"}
                          </div>
                        </div>
                        <Link className="btn btn-small" href={roomPath(r)}>
                          Results
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

function Seats({ taken, total }: { taken: number; total: number }) {
  return (
    <span className="seats" aria-label={`${taken} of ${total} players`}>
      {Array.from({ length: Math.min(total, 12) }, (_, i) => (
        <i key={i} className={i < taken ? "on" : ""} />
      ))}
      <span className="small muted">
        {taken}/{total}
      </span>
    </span>
  );
}
