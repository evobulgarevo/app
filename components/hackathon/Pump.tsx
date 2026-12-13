"use client";

import { useEffect, useRef, useState } from "react";
import SignIn from "@/components/hackathon/SignIn";
import { supabase } from "@/lib/supabase";
import { count, errorText } from "@/lib/hackathon/format";

const MAX = 10;
const EMOJI = ["🔥", "⚡", "🚀", "✨", "💥", "💜", "🎉", "😎", "💪", "🤩"];

type Particle = {
  id: number;
  e: string;
  x: number; // start, % of the bar
  y: number; // start, % of the bar
  dx: number; // px travelled to the right
  dy: number; // px of sway
  rot: number;
  size: number;
  dur: number;
  delay: number;
};

let seq = 0;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function burst(n: number, upTo: number): Particle[] {
  return Array.from({ length: n }, () => ({
    id: ++seq,
    e: EMOJI[Math.floor(Math.random() * EMOJI.length)],
    x: rand(0, Math.max(6, upTo - 4)),
    y: rand(18, 82),
    dx: rand(140, 420),
    dy: rand(-26, 26),
    rot: rand(-60, 60),
    size: rand(16, 28),
    dur: rand(0.9, 1.6),
    delay: rand(0, 0.18),
  }));
}

// The pump bar: each visitor can pump a build up to 10 times. Every pump
// pushes the bar right and blows a gust of emoji with it; the tenth is max pump.
export default function Pump(props: {
  buildId: string;
  total: number;
  mine: boolean;
  signedIn: boolean;
  loading: boolean;
  onTotal: (n: number) => void;
}) {
  const { buildId, total, mine, signedIn, loading, onTotal } = props;
  const [n, setN] = useState(0);
  const [parts, setParts] = useState<Particle[]>([]);
  const [error, setError] = useState("");
  const bar = useRef<HTMLButtonElement>(null);
  const [nudge, setNudge] = useState(false);
  const pending = useRef(0);

  useEffect(() => {
    if (!signedIn || mine) return;
    supabase
      .from("hx_build_pumps")
      .select("count")
      .eq("build_id", buildId)
      .maybeSingle()
      .then(({ data }) => setN((data?.count as number | undefined) ?? 0));
  }, [buildId, signedIn, mine]);

  // The builder sees the crowd's heat instead: one notch per 5 pumps.
  const level = mine ? Math.min(MAX, Math.ceil(total / 5)) : n;
  const pct = (level / MAX) * 100;
  const max = level >= MAX;

  // A little punch on every pump, a shake at max. Done with the Web Animations
  // API so the bar (and the emoji already flying in it) is not re-rendered.
  function punch(big: boolean) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    bar.current?.animate(
      big
        ? [
            { transform: "translateX(0)" },
            { transform: "translateX(-5px) scale(1.02)" },
            { transform: "translateX(5px) scale(1.02)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(0)" },
          ]
        : [
            { transform: "scale(1)" },
            { transform: "scale(1.012)" },
            { transform: "scale(1)" },
          ],
      { duration: big ? 420 : 200, easing: "ease-out" },
    );
  }

  function blow(amount: number, upTo: number) {
    const fresh = burst(amount, upTo);
    setParts((p) => [...p.slice(-60), ...fresh]);
  }

  async function pump() {
    if (mine) return;
    setError("");
    if (!signedIn) {
      blow(8, 30);
      setNudge(true);
      return;
    }
    if (n >= MAX) {
      blow(14, 100);
      punch(true);
      return;
    }
    const next = n + 1;
    setN(next);
    onTotal(total + 1);
    blow(next === MAX ? 34 : 6 + next, (next / MAX) * 100);
    punch(next === MAX);
    pending.current += 1;
    const { data, error: err } = await supabase.rpc("hx_pump", {
      p_build: buildId,
    });
    pending.current -= 1;
    if (err) {
      setN((cur) => Math.max(0, cur - 1));
      onTotal(total);
      return setError(errorText(err));
    }
    const row = (Array.isArray(data) ? data[0] : data) as {
      mine: number;
      pumps: number;
    };
    // Only trust the server once every pump in flight has come back.
    if (pending.current === 0) {
      setN(row.mine);
      onTotal(row.pumps);
    }
  }

  const ambient = level === 0 ? 0 : 3 + level;

  return (
    <section className={`hx-pump ${max ? "is-max" : ""}`}>
      <div className="hx-pump-head">
        <span className="hx-kicker">Pump meter</span>
        <span className="muted small">
          <b>{count(total)}</b> {total === 1 ? "pump" : "pumps"} from the crowd
          {!mine && signedIn && (
            <>
              {" "}
              · yours <b>{n}</b>/{MAX}
            </>
          )}
        </span>
      </div>

      <button
        type="button"
        ref={bar}
        className="hx-pump-bar"
        onClick={pump}
        disabled={mine || loading}
        aria-label={
          mine
            ? `Your build has ${total} pumps`
            : `Pump this build, ${n} of ${MAX}`
        }
      >
        <span className="hx-pump-ticks" aria-hidden>
          {Array.from({ length: MAX - 1 }, (_, i) => (
            <i key={i} style={{ left: `${(i + 1) * 10}%` }} />
          ))}
        </span>
        <span
          className="hx-pump-fill"
          style={{ width: `${pct}%`, opacity: pct ? 1 : 0 }}
          aria-hidden
        >
          <span className="hx-pump-wind">
            {Array.from({ length: ambient }, (_, i) => (
              <span
                key={i}
                className={i % 3 === 0 ? "hx-pump-streak" : "hx-pump-drift"}
                style={
                  {
                    "--y": `${12 + ((i * 37) % 76)}%`,
                    "--d": `${1.6 + ((i * 7) % 10) / 8}s`,
                    "--delay": `${-((i * 0.53) % 2.2)}s`,
                  } as React.CSSProperties
                }
              >
                {i % 3 === 0 ? "" : EMOJI[(i * 3) % EMOJI.length]}
              </span>
            ))}
          </span>
        </span>
        <span className="hx-pump-label">
          {mine ? (
            <>
              <span aria-hidden>🔥</span> Crowd heat
            </>
          ) : max ? (
            <>
              <span aria-hidden>🔥</span> Max pump!
            </>
          ) : n === 0 ? (
            <>
              <span aria-hidden>👆</span> Tap to pump it
            </>
          ) : (
            <>
              <span aria-hidden>⚡</span> Keep pumping
            </>
          )}
        </span>
        <span className="hx-pump-count" aria-hidden>
          {mine ? `${count(total)}` : `${n}/${MAX}`}
        </span>
        <span className="hx-pump-sparks" aria-hidden>
          {parts.map((p) => (
            <span
              key={p.id}
              className="hx-pump-p"
              onAnimationEnd={() =>
                setParts((cur) => cur.filter((c) => c.id !== p.id))
              }
              style={
                {
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  fontSize: `${p.size}px`,
                  "--dx": `${p.dx}px`,
                  "--dy": `${p.dy}px`,
                  "--rot": `${p.rot}deg`,
                  animationDuration: `${p.dur}s`,
                  animationDelay: `${p.delay}s`,
                } as React.CSSProperties
              }
            >
              {p.e}
            </span>
          ))}
        </span>
      </button>

      {error && <p className="hx-err">{error}</p>}
      {nudge && !signedIn && (
        <div className="hx-pump-nudge">
          <span className="muted small">Sign in to make your pumps count.</span>
          <SignIn small label="Sign in" />
        </div>
      )}
      {mine && (
        <span className="muted small">
          Visitors can pump your build up to 10 times each. You&apos;ll hear
          about every max pump.
        </span>
      )}
    </section>
  );
}
