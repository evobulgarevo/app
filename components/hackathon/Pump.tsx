"use client";

import { useEffect, useRef, useState } from "react";
import SignIn from "@/components/hackathon/SignIn";
import { supabase } from "@/lib/supabase";
import { count, errorText } from "@/lib/hackathon/format";

const MAX = 10;
const MEGA = 100;
// Stage 1 fills to 10 (max pump); stage 2 refills the line from 10 to 100 (mega pump).
const pctOf = (v: number) =>
  v >= MAX ? ((Math.min(v, MEGA) - MAX) / (MEGA - MAX)) * 100 : (v / MAX) * 100;
const EMOJI = ["🔥", "⚡", "🚀", "✨", "💥", "💜", "🎉", "😎", "💪", "🤩"];
const FILL_MS = 520; // how long the line takes to reach its new length
const CAP = 48; // most particles alive at once

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = () => EMOJI[Math.floor(Math.random() * EMOJI.length)];
const calm = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The pump bar: a thin rainbow line and a Pump it button. Each pump grows the
// line, and emoji peel off its tip as it moves and drift left, showing the
// distance covered. At max pump the line stops moving and emoji float up from it.
//
// Particles are plain DOM nodes driven by the Web Animations API: they never
// re-render React, run on the compositor (transform and opacity only), and
// remove themselves when done.
export default function Pump(props: {
  buildId: string;
  total: number;
  mine: boolean;
  signedIn: boolean;
  loading: boolean;
  onTotal: (n: number) => void;
}) {
  const { buildId, total, signedIn, loading, onTotal } = props;
  const [n, setN] = useState(0);
  const [error, setError] = useState("");
  const [nudge, setNudge] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const layer = useRef<HTMLSpanElement>(null);
  const pending = useRef(0);

  useEffect(() => {
    if (!signedIn) return;
    supabase
      .from("hx_build_pumps")
      .select("count")
      .eq("build_id", buildId)
      .maybeSingle()
      .then(({ data }) => setN((data?.count as number | undefined) ?? 0));
  }, [buildId, signedIn]);

  const pct = n >= MEGA ? 100 : pctOf(n);
  const max = n >= MAX;
  const mega = n >= MEGA;
  const goal = max ? MEGA : MAX;

  function particle(
    frames: Keyframe[],
    opts: { duration: number; delay?: number; size: number },
  ) {
    const host = layer.current;
    if (!host || host.childElementCount >= CAP) return;
    const el = document.createElement("span");
    el.className = "hx-pump-p";
    el.textContent = pick();
    el.style.fontSize = `${opts.size}px`;
    host.appendChild(el);
    const a = el.animate(frames, {
      duration: opts.duration,
      delay: opts.delay ?? 0,
      easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      fill: "both",
    });
    a.onfinish = () => el.remove();
    a.oncancel = () => el.remove();
  }

  // Emoji peel off the tip as it travels from `from`% to `to`% and drift left.
  function trail(from: number, to: number, amount: number) {
    const host = layer.current;
    if (!host || calm()) return;
    const w = host.clientWidth;
    for (let i = 0; i < amount; i++) {
      const f = amount === 1 ? 1 : i / (amount - 1);
      const x = ((from + (to - from) * f) / 100) * w;
      const dx = -rand(70, 200);
      const dy = rand(-18, 18);
      particle(
        [
          { transform: `translate3d(${x}px, 0, 0) scale(0.4)`, opacity: 0 },
          {
            transform: `translate3d(${x + dx * 0.15}px, ${dy * 0.4}px, 0) scale(1)`,
            opacity: 1,
            offset: 0.18,
          },
          {
            transform: `translate3d(${x + dx}px, ${dy}px, 0) scale(0.7)`,
            opacity: 0,
          },
        ],
        {
          duration: rand(1100, 1500),
          delay: f * FILL_MS * 0.85,
          size: rand(14, 20),
        },
      );
    }
  }

  // Emoji rise straight up from anywhere along the full line.
  function rise(amount: number, spread = 0) {
    const host = layer.current;
    if (!host || calm()) return;
    const w = host.clientWidth;
    for (let i = 0; i < amount; i++) {
      const x = rand(0.02, 0.98) * w;
      const up = -rand(36, 70);
      const sway = rand(-8, 8);
      particle(
        [
          { transform: `translate3d(${x}px, 6px, 0) scale(0.5)`, opacity: 0 },
          {
            transform: `translate3d(${x + sway * 0.3}px, ${up * 0.25}px, 0) scale(1)`,
            opacity: 1,
            offset: 0.25,
          },
          {
            transform: `translate3d(${x + sway}px, ${up}px, 0) scale(0.85)`,
            opacity: 0,
          },
        ],
        {
          duration: rand(1500, 2200),
          delay: spread ? rand(0, spread) : 0,
          size: rand(13, 19),
        },
      );
    }
  }

  // At max pump a slow, steady float of emoji, only while the bar is on screen
  // and the tab is visible.
  useEffect(() => {
    if (!max || calm()) return;
    const host = layer.current;
    if (!host) return;
    let seen = true;
    let timer = 0;
    const tick = () => {
      if (seen && document.visibilityState === "visible") rise(1);
      timer = window.setTimeout(tick, rand(260, 420));
    };
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(host);
    timer = window.setTimeout(tick, 300);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
    // rise only reads refs, so it is safe to leave out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max]);

  function punch(big: boolean) {
    if (calm()) return;
    btn.current?.animate(
      big
        ? [
            { transform: "scale(1)" },
            { transform: "scale(1.08)" },
            { transform: "scale(0.98)" },
            { transform: "scale(1)" },
          ]
        : [
            { transform: "scale(1)" },
            { transform: "scale(0.95)" },
            { transform: "scale(1)" },
          ],
      { duration: big ? 460 : 180, easing: "ease-out" },
    );
  }

  async function pump() {
    setError("");
    if (!signedIn) {
      trail(0, 3, 6);
      punch(false);
      setNudge(true);
      return;
    }
    if (n >= MEGA) {
      rise(12, 300);
      punch(true);
      return;
    }
    const prev = pctOf(n);
    const next = n + 1;
    setN(next);
    onTotal(total + 1);
    if (next === MAX || next === MEGA) {
      trail(prev, 100, 8);
      rise(next === MEGA ? 30 : 18, 800);
      punch(true);
    } else {
      trail(prev, pctOf(next), next > MAX ? 4 : 7);
      punch(false);
    }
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

  return (
    <section
      className={`hx-pump ${max ? "is-max" : ""} ${max && !mega ? "is-stage2" : ""} ${mega ? "is-mega" : ""}`}
    >
      <button
        type="button"
        ref={btn}
        className="hx-pump-btn"
        onClick={pump}
        disabled={loading}
        aria-label={`Pump it, ${n} of ${goal}`}
      >
        <span aria-hidden>{mega ? "🚀" : max ? "🔥" : "⚡"}</span>
        {mega ? "Mega pumped!" : max ? "Mega pump" : "Pump it"}
      </button>

      <div className="hx-pump-track" aria-hidden>
        <span className="hx-pump-line">
          <span
            className="hx-pump-fill"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </span>
        <span className="hx-pump-sparks" ref={layer} />
      </div>

      <span className="hx-pump-count">
        <b>{n}</b>/{goal}
        <span className="muted"> · {count(total)} total</span>
      </span>

      {error && <p className="hx-err">{error}</p>}
      {nudge && !signedIn && (
        <div className="hx-pump-nudge">
          <span className="muted small">Sign in to make your pumps count.</span>
          <SignIn small label="Sign in" />
        </div>
      )}
    </section>
  );
}
