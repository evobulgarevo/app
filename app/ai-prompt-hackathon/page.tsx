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
import { promptOfTheDay, type LibraryPrompt } from "@/lib/hackathon/prompts";

// Play: the hub. Pick a mode on the left, start it on the right.
const QUICK_SECONDS = 180;
const QUICK_PLAYERS = 2;
const QUICK_PROMPTS = [1, 3];

const PROMPT_CHOICES = [1, 2, 3, 5, 10];
const MINUTE_CHOICES = [1, 2, 3, 5, 10, 15, 20, 30, 60];
const CATEGORIES: Category[] = [
  "any",
  "website",
  "app",
  "mockup",
  "game",
  "landing",
];

type ModeKey = "solo" | "versus" | "room";
const MODES: {
  key: ModeKey;
  title: string;
  tag: string;
  line: string;
  action: string;
  hotkey: string;
}[] = [
  {
    key: "solo",
    title: "Solo",
    tag: "1 player · practice",
    line: "Just you and a random challenge. The clock starts right away.",
    action: "Build solo",
    hotkey: "S",
  },
  {
    key: "versus",
    title: "1v1",
    tag: "2 players · vote",
    line: "You and the next player get the same challenge. Then you vote.",
    action: "Build 1v1",
    hotkey: "V",
  },
  {
    key: "room",
    title: "Custom room",
    tag: "2–20 players · invite",
    line: "Pick the rules, share a link, and build alongside your friends.",
    action: "Custom game",
    hotkey: "C",
  },
];

type Custom = {
  prompts: number;
  minutes: number;
  players: number;
  category: Category;
};

export default function Play() {
  const me = useMe();
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [prompts, setPrompts] = useState(3);
  const [custom, setCustom] = useState(false);
  const [pick, setPick] = useState(() => promptOfTheDay());
  const [c, setC] = useState<Custom>({
    prompts: 3,
    minutes: 5,
    players: 4,
    category: "any",
  });
  const [dialog, ask] = useConfirm();

  // Settle the daily prompt on the client, so it can't differ from the server's.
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
        p_prompt_limit: c.prompts,
        p_time_limit_seconds: c.minutes * 60,
        p_max_players: c.players,
        p_category: c.category,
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
  const start = (m: ModeKey) =>
    m === "solo" ? solo() : m === "versus" ? versus() : setCustom((v) => !v);
  const label = (m: ModeKey) => {
    if (m === "solo" && busy === "solo") return "Starting…";
    if (m === "versus" && busy === "versus") return "Finding a player…";
    if (m === "room") return custom ? "Close" : "Custom game";
    return MODES.find((x) => x.key === m)!.action;
  };
  const disabled = (m: ModeKey) => (m === "room" ? !!activeId : locked);

  // Keyboard: S, V, C start a mode (not while typing).
  useEffect(() => {
    if (!me.signedIn) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        el.closest("input, textarea, [contenteditable]")
      )
        return;
      const m = MODES.find(
        (x) => x.hotkey.toLowerCase() === e.key.toLowerCase(),
      );
      if (m && !disabled(m.key)) start(m.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (me.loading) return <main className="hx-page" />;

  const lesson = LESSONS[0];
  const shared = { start, label, disabled, prompts, setPrompts };
  const customPanel =
    custom && !activeId ? (
      <CustomPanel
        c={c}
        setC={setC}
        busy={busy}
        locked={locked}
        onCreate={create}
      />
    ) : null;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-play-page">
        {activeId && (
          <div className="hx-banner hx-banner-top">
            <span>
              <span className="hx-live-dot">Live</span> You have a hackathon in
              progress.
            </span>
            <span className="hx-banner-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={!!busy}
                onClick={leaveActive}
              >
                Leave it
              </button>
              <Link
                className="btn btn-primary btn-small"
                href={`${BASE}/h/${activeId}`}
              >
                Back to it
              </Link>
            </span>
          </div>
        )}

        <LauncherLayout
          {...shared}
          signedIn={me.signedIn}
          lesson={lesson}
          pick={pick}
          custom={customPanel}
          error={error}
          customOpen={custom}
        />

        <section className="hx-hub-section">
          <div className="hx-hub-section-head">
            <div>
              <span className="hx-kicker">Builds</span>
              <h2>Latest from the arena</h2>
            </div>
            <Link href={`${BASE}/builds`} className="btn btn-small">
              All builds →
            </Link>
          </div>
          <BuildGrid
            sort="new"
            pageSize={6}
            meId={me.signedIn ? me.id : null}
            empty={
              <p className="muted">
                Nothing here yet. Finish a game and your build shows up here.
              </p>
            }
          />
        </section>

        <Footer />
      </main>
      {dialog}
    </>
  );
}

type Shared = {
  start: (m: ModeKey) => void;
  label: (m: ModeKey) => string;
  disabled: (m: ModeKey) => boolean;
  prompts: number;
  setPrompts: (n: number) => void;
};

function PromptsSwitch({
  prompts,
  setPrompts,
}: {
  prompts: number;
  setPrompts: (n: number) => void;
}) {
  return (
    <div className="hx-pill-seg" role="group" aria-label="Prompts per player">
      {QUICK_PROMPTS.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={prompts === n}
          onClick={() => setPrompts(n)}
        >
          {promptsLabel(n)}
        </button>
      ))}
    </div>
  );
}

function Head({ title, line }: { title: React.ReactNode; line: string }) {
  return (
    <header className="hx-hub-head hx-rise">
      <span className="hx-eyebrow">
        <i aria-hidden /> Prompt hackathons · 3-minute builds
      </span>
      <h1 className="hx-grad">{title}</h1>
      <p className="muted">{line}</p>
    </header>
  );
}

/* ---------------------------------------------------------- the launcher */
function LauncherLayout(
  props: Shared & {
    signedIn: boolean;
    lesson: (typeof LESSONS)[number];
    pick: LibraryPrompt;
    custom: React.ReactNode;
    error: string;
    customOpen: boolean;
  },
) {
  // The picture on the right follows whatever mode is pointed at; a click starts it.
  const [sel, setSel] = useState<ModeKey>("solo");
  const m = MODES.find((x) => x.key === sel)!;
  return (
    <>
      <div className="hx-launch-head">
        <Head
          title="Ready when you are."
          line="Pick a mode and you're in. Every game gets a random challenge and a clock."
        />
      </div>
      <div className="hx-surface hx-launcher">
        <div className="hx-launch-list">
          <div className="hx-launch-list-head">
            <span className="hx-kicker">Quick games · 3 min</span>
            <PromptsSwitch
              prompts={props.prompts}
              setPrompts={props.setPrompts}
            />
          </div>
          {MODES.map((x) => {
            const open = x.key === "room" && props.customOpen;
            return (
              <button
                key={x.key}
                type="button"
                className={`hx-launch-row${sel === x.key ? " is-on" : ""}`}
                aria-expanded={x.key === "room" ? open : undefined}
                disabled={props.signedIn && props.disabled(x.key)}
                onMouseEnter={() => setSel(x.key)}
                onFocus={() => setSel(x.key)}
                onClick={() => {
                  setSel(x.key);
                  if (props.signedIn) props.start(x.key);
                }}
              >
                <span className="hx-launch-mini">
                  <ModeArt mode={x.key} />
                </span>
                <span className="grow">
                  <strong>{x.title}</strong>
                  <span className="hx-tag">{x.tag}</span>
                </span>
                {props.signedIn && (
                  <span className="hx-launch-cta">
                    {x.key === "room"
                      ? open
                        ? "Close"
                        : "Set up"
                      : props.label(x.key)}
                    <span aria-hidden>
                      {x.key === "room" ? (open ? "×" : "+") : "→"}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="hx-launch-stage">
          <div className="hx-launch-art" key={sel}>
            <ModeArt mode={sel} live />
          </div>
          <h2>{m.title}</h2>
          <p className="muted">{m.line}</p>
          {props.signedIn ? (
            <p className="hx-launch-keys">
              Press <kbd className="hx-kbd">S</kbd>{" "}
              <kbd className="hx-kbd">V</kbd> or <kbd className="hx-kbd">C</kbd>{" "}
              to start from the keyboard
            </p>
          ) : (
            <div className="hx-launch-go">
              <SignIn label="Sign in with Google to play" />
            </div>
          )}
        </div>
        {props.custom && <div className="hx-launch-custom">{props.custom}</div>}
      </div>
      {props.error && <p className="hx-err hx-launch-err">{props.error}</p>}
      <div className="hx-bento hx-bento-info">
        <HowItWorks />
        <LessonCard lesson={props.lesson} />
        <PromptCard pick={props.pick} />
      </div>
    </>
  );
}

/* ---------------------------------------------------------- shared parts */
function HowItWorks() {
  return (
    <div className="hx-surface hx-card-side">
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
  );
}

function LessonCard({ lesson }: { lesson: (typeof LESSONS)[number] }) {
  return (
    <Link
      href={`${BASE}/academy/${lesson.slug}`}
      className="hx-surface hx-card-side hx-card-link"
    >
      <span className="hx-kicker">Academy · lesson 1</span>
      <strong>{lesson.title}</strong>
      <span className="muted small">{lesson.summary}</span>
      <span className="hx-card-cta">Start learning →</span>
    </Link>
  );
}

function PromptCard({ pick }: { pick: LibraryPrompt }) {
  return (
    <div className="hx-surface hx-card-side">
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
  );
}

function CustomPanel(props: {
  c: Custom;
  setC: React.Dispatch<React.SetStateAction<Custom>>;
  busy: string;
  locked: boolean;
  onCreate: () => void;
}) {
  const { c, setC } = props;
  const set = (patch: Partial<Custom>) => setC((v) => ({ ...v, ...patch }));
  return (
    <div className="hx-custom-panel">
      <div className="hx-form">
        <Field label="Prompts each">
          {PROMPT_CHOICES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={c.prompts === n}
              onClick={() => set({ prompts: n })}
            >
              {n}
            </button>
          ))}
        </Field>
        <Field label="Time limit">
          {MINUTE_CHOICES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={c.minutes === n}
              onClick={() => set({ minutes: n })}
            >
              {n}m
            </button>
          ))}
        </Field>
        <div className="hx-field">
          <span>Players</span>
          <div className="hx-stepper">
            <button
              type="button"
              onClick={() => set({ players: Math.max(2, c.players - 1) })}
              aria-label="Fewer players"
            >
              −
            </button>
            <strong>{c.players}</strong>
            <button
              type="button"
              onClick={() => set({ players: Math.min(20, c.players + 1) })}
              aria-label="More players"
            >
              +
            </button>
            <span className="muted small">Starts when every seat is taken</span>
          </div>
        </div>
        <Field label="Challenge">
          {CATEGORIES.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={c.category === k}
              onClick={() => set({ category: k })}
            >
              {CATEGORY_LABEL[k]}
            </button>
          ))}
        </Field>
        <div className="hx-form-foot">
          <button
            type="button"
            className="btn btn-primary"
            disabled={props.locked}
            onClick={props.onCreate}
          >
            {props.busy === "create" ? "Creating…" : "Create room"}
          </button>
          <span className="muted small">
            {promptsLabel(c.prompts)} · {c.minutes} min · {c.players} players.
            You get an invite link next.
          </span>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="hx-field">
      <span>{label}</span>
      <div className="hx-seg hx-seg-wrap">{children}</div>
    </div>
  );
}
