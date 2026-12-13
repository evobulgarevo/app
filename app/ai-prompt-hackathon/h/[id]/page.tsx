"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { supabase } from "@/lib/supabase";
import { accessToken, useMe } from "@/lib/hackathon/useMe";
import { useNow } from "@/lib/hackathon/useNow";
import { BASE } from "@/lib/hackathon/base";
import { parseRoomRef, roomPath } from "@/lib/hackathon/links";
import {
  CATEGORY_LABEL,
  KIND_LABEL,
  type Hackathon,
  type Player,
  type Prompt,
} from "@/lib/hackathon/types";
import {
  clock,
  errorText,
  minutesLabel,
  promptsLabel,
} from "@/lib/hackathon/format";
import { Window } from "@/components/hackathon/Chrome";
import { useConfirm } from "@/components/hackathon/Confirm";

const ERROR_MARK = "[[HX_ERROR]]";

export default function Room() {
  const { id: ref } = useParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const target = useMemo(() => parseRoomRef(ref), [ref]);
  const [id, setId] = useState<string | null>(
    "id" in target ? target.id : null,
  );

  const [h, setH] = useState<Hackathon | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // A readable link carries the room's code; find the room it belongs to.
  useEffect(() => {
    if (!me.signedIn) return;
    if ("id" in target) {
      setId(target.id);
      return;
    }
    let stop = false;
    supabase
      .from("hx_hackathons")
      .select("id")
      .eq("code", target.code)
      .maybeSingle()
      .then(({ data }) => {
        if (stop) return;
        if (data) setId((data as { id: string }).id);
        else setMissing(true);
      });
    return () => {
      stop = true;
    };
  }, [me.signedIn, target]);

  const load = useCallback(async () => {
    if (!id) return;
    const [{ data: hs }, { data: ps }] = await Promise.all([
      supabase.from("hx_hackathons").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("hx_players")
        .select("*")
        .eq("hackathon_id", id)
        .order("joined_at"),
    ]);
    if (!hs) {
      setMissing(true);
      return;
    }
    setH(hs as Hackathon);
    setPlayers((ps ?? []) as Player[]);
    // Row-level security returns only my prompts while building, everyone's after.
    const { data: pr } = await supabase
      .from("hx_prompts")
      .select("*")
      .eq("hackathon_id", id)
      .order("n");
    setPrompts((pr ?? []) as Prompt[]);
    const { data: v } = await supabase
      .from("hx_votes")
      .select("voter_id,target_id")
      .eq("hackathon_id", id);
    const mine = (v ?? []).find(
      (x: { voter_id: string }) => x.voter_id === me.id,
    ) as { target_id: string } | undefined;
    setMyVote(mine?.target_id ?? null);
  }, [id, me.id]);

  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (!me.signedIn || !id) return;
    load();
    const refresh = () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(load, 200);
    };
    const ch = supabase
      .channel(`hx-room-${id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "hx_hackathons",
          filter: `id=eq.${id}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "hx_players",
          filter: `hackathon_id=eq.${id}`,
        },
        refresh,
      )
      .subscribe();
    const poll = window.setInterval(load, 10000);
    return () => {
      supabase.removeChannel(ch);
      window.clearInterval(poll);
    };
  }, [me.signedIn, id, load]);

  // Show the readable link in the address bar (old links and codes lead here too).
  const pretty = h ? roomPath(h) : null;
  useEffect(() => {
    if (pretty && window.location.pathname !== pretty) {
      window.history.replaceState(
        window.history.state,
        "",
        pretty + window.location.search,
      );
    }
  }, [pretty]);

  const now = useNow(!!h && (h.status === "live" || h.status === "voting"));

  // When a deadline passes, nudge the database to move the game on.
  const deadline =
    h?.status === "live"
      ? h.ends_at
      : h?.status === "voting"
        ? h.voting_ends_at
        : null;
  const overdue = !!deadline && now >= new Date(deadline).getTime();
  useEffect(() => {
    if (!overdue || !h) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      await supabase.rpc("hx_advance", { p_id: h.id });
      load();
    };
    tick();
    const t = window.setInterval(tick, 4000);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [overdue, h, load]);

  // Someone who left stays in the list (for the record) but is no longer playing.
  const [dialog, ask] = useConfirm();
  const mine = players.find((p) => p.user_id === me.id);
  const isPlayer = !!mine && !mine.left_at;
  const inPlay = players.filter((p) => !p.left_at);

  async function leave() {
    if (!h) return;
    const practice = h.max_players === 1;
    const ok = await ask({
      title: practice ? "Leave this practice game?" : "Leave this game?",
      body: practice
        ? "It ends now and nothing is saved."
        : "You can't come back, and your build won't be voted on or published.",
      confirm: "Leave game",
      cancel: "Keep playing",
      danger: true,
    });
    if (!ok) return;
    act(
      () => supabase.rpc("hx_leave", { p_id: h.id }),
      () => router.push(BASE),
    );
  }

  async function act(
    fn: () => PromiseLike<{ error: unknown }>,
    after?: () => void,
  ) {
    setBusy(true);
    setError("");
    const { error: err } = await fn();
    setBusy(false);
    if (err) setError(errorText(err));
    else {
      after?.();
      load();
    }
  }

  if (me.loading) return <main className="hx-page" />;
  if (!me.signedIn) {
    return (
      <main className="hx-page">
        <Header me={me} />
        <section className="hx-hero">
          <h1>You have been invited to a hackathon.</h1>
          <p>Sign in to take a seat.</p>
          <SignIn label="Sign in with Google to join" />
        </section>
      </main>
    );
  }
  if (missing) {
    return (
      <main className="hx-page">
        <Header me={me} />
        <section className="hx-hero">
          <h1>That hackathon does not exist.</h1>
          <Link className="btn" href={BASE}>
            Back to the lobby
          </Link>
        </section>
      </main>
    );
  }
  if (!h)
    return (
      <main className="hx-page">
        <Header me={me} />
      </main>
    );

  return (
    <main className="hx-page">
      <Header me={me} />
      {dialog}
      <div className="hx-room-meta">
        <Link href={BASE} className="muted">
          ← Back
        </Link>
        <span className="muted">
          {h.max_players === 1 ? "Practice" : `${h.max_players} players`} ·{" "}
          {promptsLabel(h.prompt_limit)} · {minutesLabel(h.time_limit_seconds)}
        </span>
        {mine?.left_at && <span className="hx-chip">You left</span>}
        {isPlayer && (h.status === "live" || h.status === "voting") && (
          <button
            type="button"
            className="btn btn-small hx-leave"
            disabled={busy}
            onClick={leave}
          >
            ✕ Leave game
          </button>
        )}
      </div>
      {error && <p className="hx-err hx-error">{error}</p>}

      {h.status === "waiting" && (
        <Waiting
          h={h}
          players={players}
          meId={me.id}
          isPlayer={isPlayer}
          busy={busy}
          onJoin={() => act(() => supabase.rpc("hx_join", { p_id: h.id }))}
          onLeave={() =>
            act(
              () => supabase.rpc("hx_leave", { p_id: h.id }),
              () => router.push(BASE),
            )
          }
        />
      )}

      {h.status === "cancelled" && (
        <section className="hx-hero">
          <h1>
            {h.ends_at
              ? "This game was closed: everyone left."
              : "This room closed before it started."}
          </h1>
          <Link className="btn btn-primary" href={BASE}>
            Find another
          </Link>
        </section>
      )}

      {h.status === "live" && (
        <Live
          h={h}
          players={inPlay}
          prompts={prompts}
          meId={me.id}
          isPlayer={isPlayer}
          now={now}
          reload={load}
        />
      )}

      {h.status === "voting" && (
        <Voting
          h={h}
          players={inPlay}
          prompts={prompts}
          meId={me.id}
          isPlayer={isPlayer}
          myVote={myVote}
          now={now}
          busy={busy}
          onVote={(target) =>
            act(() => supabase.rpc("hx_vote", { p_id: h.id, p_target: target }))
          }
        />
      )}

      {h.status === "finished" && (
        <Results h={h} players={players} prompts={prompts} meId={me.id} />
      )}
    </main>
  );
}

/* ---------------------------------------------------------------- waiting */

function Waiting(props: {
  h: Hackathon;
  players: Player[];
  meId: string;
  isPlayer: boolean;
  busy: boolean;
  onJoin: () => void;
  onLeave: () => void;
}) {
  const { h, players, meId, isPlayer, busy } = props;
  const [copied, setCopied] = useState(false);
  const left = h.max_players - players.length;

  function copy() {
    navigator.clipboard
      ?.writeText(`${window.location.origin}${roomPath(h)}`)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      });
  }

  return (
    <section className="hx-waiting">
      <div className="hx-waiting-head">
        <div className="pulse" aria-hidden />
        <h1>
          Waiting for {left} more {left === 1 ? "player" : "players"}
        </h1>
        <p className="muted">
          The objective stays secret until the room is full. Then everyone gets
          the same random{" "}
          {h.category === "any"
            ? "challenge"
            : CATEGORY_LABEL[h.category].toLowerCase() + " challenge"}
          , and the {minutesLabel(h.time_limit_seconds)} clock starts.
        </p>
      </div>

      <ul className="hx-seats">
        {Array.from({ length: h.max_players }, (_, i) => {
          const p = players[i];
          return (
            <li key={i} className={p ? "taken" : ""}>
              {p ? (
                <>
                  <span className="hx-avatar">
                    {p.display_name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>
                    {p.display_name}
                    {p.user_id === meId && (
                      <span className="muted"> (you)</span>
                    )}
                    {p.user_id === h.creator_id && (
                      <span className="muted"> · host</span>
                    )}
                  </span>
                </>
              ) : (
                <span className="muted">Open seat</span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="hx-actions">
        <button type="button" className="btn" onClick={copy}>
          {copied ? "Link copied" : "Copy invite link"}
        </button>
        {isPlayer ? (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={props.onLeave}
          >
            Leave room
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || left <= 0}
            onClick={props.onJoin}
          >
            Take a seat
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- live */

function Objective({ h }: { h: Hackathon }) {
  return (
    <div className="hx-objective">
      <span className="hx-chip hx-chip-accent">
        {KIND_LABEL[h.objective_kind ?? ""] ?? "Objective"}
      </span>
      <p>{h.objective}</p>
    </div>
  );
}

function Timer({
  until,
  now,
  label,
}: {
  until: string | null;
  now: number;
  label: string;
}) {
  const ms = until ? new Date(until).getTime() - now : 0;
  return (
    <div className={`hx-timer ${ms < 30000 ? "low" : ""}`}>
      <span className="muted small">{label}</span>
      <strong>{clock(ms)}</strong>
    </div>
  );
}

function Preview({ html, title }: { html: string | null; title: string }) {
  if (!html)
    return <div className="hx-preview empty muted">Nothing built yet.</div>;
  // No allow-same-origin: the page can run scripts but cannot touch BOFFO_ or the player's sign-in.
  return (
    <iframe
      className="hx-preview"
      title={title}
      sandbox="allow-scripts"
      srcDoc={html}
    />
  );
}

function Live(props: {
  h: Hackathon;
  players: Player[];
  prompts: Prompt[];
  meId: string;
  isPlayer: boolean;
  now: number;
  reload: () => Promise<unknown> | void;
}) {
  const { h, players, prompts, meId, isPlayer, now, reload } = props;
  const mine = prompts.filter((p) => p.user_id === meId);
  const me = players.find((p) => p.user_id === meId);
  const used = me?.prompts_used ?? 0;
  const left = h.prompt_limit - used;
  const ownLatest =
    [...mine].reverse().find((p) => p.status === "done")?.output_html ?? null;
  // A continued game starts from the build it continues.
  const [baseHtml, setBaseHtml] = useState<string | null>(null);
  useEffect(() => {
    if (!h.base_build_id) return;
    supabase
      .from("hx_builds")
      .select("html")
      .eq("id", h.base_build_id)
      .maybeSingle()
      .then(({ data }) =>
        setBaseHtml((data as { html: string } | null)?.html ?? null),
      );
  }, [h.base_build_id]);
  const latest = ownLatest ?? baseHtml;
  const continuing = !!h.base_build_id;
  const done = !!me?.done_at;
  const [dialog, ask] = useConfirm();
  const [finishing, setFinishing] = useState(false);
  const timeUp = !!h.ends_at && now >= new Date(h.ends_at).getTime();
  const solo = h.max_players === 1;

  const [text, setText] = useState("");
  const [building, setBuilding] = useState(false);
  const [streamed, setStreamed] = useState("");
  const [err, setErr] = useState("");
  const [view, setView] = useState<"preview" | "code">("preview");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [task, twist] = splitTwist(h.objective ?? "");
  const starters =
    used === 0 && !continuing ? firstStarters(twist) : FOLLOW_UPS;
  function applyStarter(s: string) {
    setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n${s}` : s));
    window.setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      // Select the first [bracket] so it can be typed over.
      const i = el.value.indexOf("[");
      const j = el.value.indexOf("]", i);
      if (i >= 0 && j > i) el.setSelectionRange(i, j + 1);
    }, 0);
  }
  // While a build runs the countdown holds still; the server moves the end back afterwards.
  const [frozenAt, setFrozenAt] = useState<number | null>(null);

  async function submit() {
    if (!text.trim() || building) return;
    setBuilding(true);
    setFrozenAt(Date.now());
    setErr("");
    setStreamed("");
    try {
      const res = await fetch(`${BASE}/api/prompt`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await accessToken()}`,
        },
        body: JSON.stringify({ hackathonId: h.id, prompt: text }),
      });
      if (!res.ok || !res.body) {
        const j = await res
          .json()
          .catch(() => ({ error: "The build failed." }));
        throw new Error(j.error ?? "The build failed.");
      }
      setText("");
      reload();
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let all = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        all += dec.decode(value, { stream: true });
        setStreamed(all);
      }
      const at = all.indexOf(ERROR_MARK);
      if (at >= 0) setErr(all.slice(at + ERROR_MARK.length).trim());
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBuilding(false);
      setStreamed("");
      // Unfreeze only once the reload has the extended end time, so the number does not jump.
      Promise.resolve(reload()).finally(() => setFrozenAt(null));
    }
  }

  async function finish() {
    const leftLabel = left === 1 ? "1 prompt" : `${left} prompts`;
    const ok = await ask({
      title: "Finish now?",
      body: solo
        ? `Your latest build is saved and the game ends. You still have ${leftLabel} and ${clock(ms)} left.`
        : `Your latest build is locked in. The vote starts when everyone is done or the clock runs out.`,
      confirm: "Finish",
      cancel: "Keep building",
    });
    if (!ok) return;
    setFinishing(true);
    setErr("");
    const { error } = await supabase.rpc("hx_done", { p_id: h.id });
    setFinishing(false);
    if (error) setErr(errorText(error));
    reload();
  }

  const ms = h.ends_at ? new Date(h.ends_at).getTime() - (frozenAt ?? now) : 0;
  const pct = Math.max(
    0,
    Math.min(100, (ms / (h.time_limit_seconds * 1000)) * 100),
  );

  const low = ms < 30000 && !building;
  const tabs = (
    <span className="hx-win-tabs">
      <button
        type="button"
        aria-pressed={view === "preview"}
        onClick={() => setView("preview")}
      >
        Preview
      </button>
      <button
        type="button"
        aria-pressed={view === "code"}
        onClick={() => setView("code")}
      >
        Code
      </button>
    </span>
  );

  return (
    <div className="hx-arena">
      {dialog}
      <header className="hx-arena-head">
        <div className="hx-arena-task">
          <span className="hx-arena-kind">
            {KIND_LABEL[h.objective_kind ?? ""] ?? "Challenge"}
            {continuing ? " · Keep building" : ""}
          </span>
          <h1 className="hx-arena-challenge">{task}</h1>
          {twist && (
            <p className="hx-arena-twist">
              <span>Twist</span>
              {twist}
            </p>
          )}
          {!solo && (
            <span className="hx-avatars hx-arena-players" aria-label="Players">
              {players.map((p) => (
                <span
                  key={p.user_id}
                  className={`hx-avatar ${p.user_id === meId ? "is-me" : ""}`}
                  title={`${p.display_name}: ${p.prompts_used} of ${h.prompt_limit} prompts used`}
                >
                  {p.display_name.slice(0, 1).toUpperCase()}
                </span>
              ))}
            </span>
          )}
        </div>
        <div
          className={`hx-arena-clock ${low ? "low" : ""} ${building ? "paused" : ""}`}
        >
          <strong className="hx-clock">{timeUp ? "0:00" : clock(ms)}</strong>
          <span>{building ? "Paused while AI builds" : "Time left"}</span>
        </div>
      </header>
      <div
        className={`hx-arena-progress ${low ? "low" : ""} ${building ? "paused" : ""}`}
        aria-hidden
      >
        <i style={{ width: `${pct}%` }} />
      </div>

      {isPlayer && done ? (
        <div className="hx-done-card">
          <span className="hx-done-mark" aria-hidden>
            ✓
          </span>
          <div>
            <strong>You finished.</strong>
            <span className="muted small">
              {solo
                ? "Saving your build…"
                : "Your build is locked in. The vote starts when the others finish or the clock runs out."}
            </span>
          </div>
        </div>
      ) : isPlayer ? (
        <div className={`hx-prompt-card ${building ? "is-building" : ""}`}>
          <label htmlFor="hx-prompt-input" className="hx-sr">
            Your prompt
          </label>
          <textarea
            id="hx-prompt-input"
            ref={inputRef}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              left <= 0
                ? "All prompts used."
                : used === 0 && !continuing
                  ? "Describe what to build. Be specific: every prompt counts."
                  : "What should change in your build?"
            }
            maxLength={4000}
            rows={3}
            disabled={building || left <= 0 || timeUp}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
          />
          <div className="hx-prompt-bar">
            <span className="hx-prompt-count">
              <span className="dots" aria-hidden>
                {Array.from({ length: h.prompt_limit }, (_, i) => (
                  <i key={i} className={i < used ? "used" : ""} />
                ))}
              </span>
              {left > 0
                ? `Prompt ${used + 1} of ${h.prompt_limit}`
                : "All prompts used"}
            </span>
            <span className="hx-prompt-note">
              {err ? (
                <span className="hx-err">{err}</span>
              ) : left <= 0 && !building ? (
                solo ? (
                  "Wrapping up…"
                ) : (
                  "Done. The vote starts when the clock runs out or everyone is done."
                )
              ) : (
                <>
                  <kbd className="hx-kbd">Ctrl</kbd>
                  <kbd className="hx-kbd">Enter</kbd> to build · the clock stops
                  while it builds
                </>
              )}
            </span>
            <button
              type="button"
              className="btn btn-ghost hx-finish-btn"
              disabled={building || finishing || !ownLatest || timeUp}
              title={
                ownLatest
                  ? "End your game now with the build you have"
                  : "Build something first"
              }
              onClick={finish}
            >
              {finishing ? "Finishing…" : "Finish"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={building || !text.trim() || left <= 0 || timeUp}
              onClick={submit}
            >
              {building ? "Building…" : "Build →"}
            </button>
          </div>
        </div>
      ) : (
        <p className="muted hx-watch">
          You are watching. Builds stay hidden until the clock stops, then the
          players vote.
        </p>
      )}

      {isPlayer && !done && left > 0 && !timeUp && (
        <div className="hx-starters" aria-label="Prompt starters">
          <span className="hx-starters-label">
            {used === 0 ? "Start from" : "Quick follow-ups"}
          </span>
          {starters.map((s) => (
            <button
              key={s.label}
              type="button"
              disabled={building}
              onClick={() => applyStarter(s.text)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {isPlayer && mine.length > 0 && (
        <ol className="hx-history" aria-label="Your prompts">
          {mine.map((p) => (
            <li key={p.id} title={p.prompt}>
              <b>{p.n}</b>
              <span>{p.prompt}</span>
            </li>
          ))}
        </ol>
      )}

      <section className="hx-stage">
        {isPlayer ? (
          <Window
            className="hx-stage-window"
            url="your-build.html"
            status={
              <>
                <span
                  className={`hx-live-dot ${building ? "is-building" : latest ? "" : "is-idle"}`}
                >
                  {building
                    ? `Building · ${streamed.length.toLocaleString()} chars`
                    : latest
                      ? "Live"
                      : "Empty"}
                </span>
                {tabs}
              </>
            }
          >
            {building && view === "preview" ? (
              <pre className="hx-stream">
                {streamed.slice(-3000) || "Starting the build…"}
              </pre>
            ) : view === "code" ? (
              <pre className="hx-stream">
                {building ? streamed : (latest ?? "Nothing built yet.")}
              </pre>
            ) : latest ? (
              <Preview html={latest} title="Your build" />
            ) : (
              <div className="hx-stage-empty">
                <span className="hx-kicker">Your build appears here</span>
                <p className="muted">
                  Write your first prompt above and press Build.
                </p>
              </div>
            )}
          </Window>
        ) : (
          <div className="hx-preview empty muted">
            Builds appear here when the clock stops.
          </div>
        )}
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- voting */

function finalBuild(prompts: Prompt[], userId: string): string | null {
  const done = prompts.filter(
    (p) => p.user_id === userId && p.status === "done",
  );
  return done.length ? done[done.length - 1].output_html : null;
}

function Entry(props: {
  h: Hackathon;
  player: Player;
  prompts: Prompt[];
  meId: string;
  footer?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  const { player, prompts, meId } = props;
  const [open, setOpen] = useState(false);
  const html = finalBuild(prompts, player.user_id);
  const theirs = prompts.filter(
    (p) => p.user_id === player.user_id && p.status === "done",
  );
  return (
    <article className="hx-entry">
      <header>
        <span className="hx-avatar">
          {player.display_name.slice(0, 1).toUpperCase()}
        </span>
        <strong className="grow">
          {player.display_name}
          {player.user_id === meId && <span className="muted"> (you)</span>}
        </strong>
        {props.badge}
      </header>
      <div className="hx-entry-frame">
        <Preview html={html} title={`${player.display_name}'s build`} />
        {html && (
          <button
            type="button"
            className="btn btn-small hx-expand"
            onClick={() => setOpen(true)}
          >
            Full screen
          </button>
        )}
      </div>
      {theirs.length > 0 && (
        <details className="hx-prompts">
          <summary>
            {theirs.length === 1
              ? "The prompt"
              : `The ${theirs.length} prompts`}
          </summary>
          <ol>
            {theirs.map((p) => (
              <li key={p.id}>{p.prompt}</li>
            ))}
          </ol>
        </details>
      )}
      {props.footer}
      {open && html && (
        <div
          className="hx-modal"
          role="dialog"
          aria-label={`${player.display_name}'s build`}
        >
          <div className="hx-modal-bar">
            <strong>{player.display_name}</strong>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
          <Preview
            html={html}
            title={`${player.display_name}'s build, full screen`}
          />
        </div>
      )}
    </article>
  );
}

function Voting(props: {
  h: Hackathon;
  players: Player[];
  prompts: Prompt[];
  meId: string;
  isPlayer: boolean;
  myVote: string | null;
  now: number;
  busy: boolean;
  onVote: (target: string) => void;
}) {
  const { h, players, prompts, meId, isPlayer, myVote, now, busy, onVote } =
    props;
  const entries = players.filter((p) => p.last_output_at);
  return (
    <div className="hx-live">
      <div className="hx-live-top">
        <Objective h={h} />
        <Timer until={h.voting_ends_at} now={now} label="Voting closes in" />
      </div>
      <p className="hx-lede">
        {isPlayer
          ? myVote
            ? `You voted for ${players.find((p) => p.user_id === myVote)?.display_name}. You can change it until voting closes.`
            : "Pencils down. Try each build, then vote for the best one. You cannot vote for your own."
          : "Players are voting now."}
      </p>
      <div className="hx-entries">
        {entries.map((p) => (
          <Entry
            key={p.user_id}
            h={h}
            player={p}
            prompts={prompts}
            meId={meId}
            badge={
              myVote === p.user_id ? (
                <span className="hx-chip hx-chip-accent">Your vote</span>
              ) : undefined
            }
            footer={
              isPlayer && p.user_id !== meId ? (
                <button
                  type="button"
                  className={`btn ${myVote === p.user_id ? "" : "btn-primary"}`}
                  disabled={busy || myVote === p.user_id}
                  onClick={() => onVote(p.user_id)}
                >
                  {myVote === p.user_id
                    ? "Voted"
                    : `Vote for ${p.display_name}`}
                </button>
              ) : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- results */

function Results({
  h,
  players,
  prompts,
  meId,
}: {
  h: Hackathon;
  players: Player[];
  prompts: Prompt[];
  meId: string;
}) {
  const ranked = useMemo(
    () =>
      [...players].sort(
        (a, b) => (a.place ?? 999) - (b.place ?? 999) || b.votes - a.votes,
      ),
    [players],
  );
  const winners = ranked.filter((p) => p.place === 1);
  const medal = (place: number | null) =>
    place === 1 ? "🥇" : place === 2 ? "🥈" : place === 3 ? "🥉" : "";
  const solo = h.max_players === 1;

  return (
    <div className="hx-live">
      <div className="hx-winner">
        <span className="muted small">
          {solo ? "Solo practice" : "Final results"}
        </span>
        <h1>
          {solo
            ? winners.length
              ? "Practice complete"
              : "No build this time"
            : winners.length === 0
              ? "Nobody finished a build"
              : winners.length === 1
                ? `${winners[0].display_name} wins!`
                : `${winners.map((w) => w.display_name).join(" and ")} tie for first!`}
        </h1>
        <p className="muted">{h.objective}</p>
        <div className="hx-actions">
          <Link className="btn btn-primary" href={BASE}>
            {solo ? "Practice again" : "Play again"}
          </Link>
          {winners.length > 0 && (
            <Link className="btn" href={`${BASE}/builds?tab=mine`}>
              See it in the feed
            </Link>
          )}
        </div>
      </div>

      <div className="hx-entries">
        {ranked
          .filter((p) => p.last_output_at)
          .map((p) => (
            <Entry
              key={p.user_id}
              h={h}
              player={p}
              prompts={prompts}
              meId={meId}
              badge={
                solo ? undefined : (
                  <span className="hx-chip">
                    {medal(p.place)} #{p.place} · {p.votes}{" "}
                    {p.votes === 1 ? "vote" : "votes"}
                  </span>
                )
              }
            />
          ))}
      </div>
      {ranked.some((p) => !p.last_output_at) && (
        <p className="muted small">
          No build:{" "}
          {ranked
            .filter((p) => !p.last_output_at)
            .map((p) => p.display_name)
            .join(", ")}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------- prompt starters */
// The challenge text ends with "Twist: …"; show the two parts apart.
function splitTwist(objective: string): [string, string] {
  const i = objective.search(/\bTwist:/i);
  if (i < 0) return [objective, ""];
  return [
    objective.slice(0, i).trim(),
    objective
      .slice(i)
      .replace(/^Twist:\s*/i, "")
      .trim(),
  ];
}

type Starter = { label: string; text: string };

function firstStarters(twist: string): Starter[] {
  const tw = twist ? ` Twist: ${twist}` : "";
  return [
    {
      label: "Full first build",
      text: `Build a [type of page] for [audience]. Sections, in order: [1], [2], [3]. Style: [mood], [colours].${tw} Make the twist the centrepiece.`,
    },
    {
      label: "Dark and sleek",
      text: `Build it with a near-black background, one bright accent colour, large bold headlines and generous spacing.${tw}`,
    },
    {
      label: "Playful and bright",
      text: `Build it bright and playful: pastel colours, rounded shapes, a friendly font and small hover animations.${tw}`,
    },
    {
      label: "Small game",
      text: `Build it as a small browser game. Controls: [keys or clicks]. Score when [rule], lose when [rule]. Show the score and a Play again button.${tw}`,
    },
  ];
}

const FOLLOW_UPS: Starter[] = [
  {
    label: "Fix a bug",
    text: "Something is broken: when I [action], [what happens], but it should [expected]. Fix only this; change nothing else.",
  },
  {
    label: "Restyle",
    text: "Restyle the page: [colours], [font feel], [spacing]. Keep all the content and features the same.",
  },
  {
    label: "Stronger twist",
    text: "Make the twist the most visible part of the page. Keep everything else the same.",
  },
  {
    label: "Polish",
    text: "Finishing touches, keep everything else the same: 1. [change]. 2. [change]. 3. Add one memorable detail.",
  },
];
