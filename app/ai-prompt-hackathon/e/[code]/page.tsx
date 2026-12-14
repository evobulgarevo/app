"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { Thumb } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count, errorText } from "@/lib/hackathon/format";
import { KIND_LABEL, type Build } from "@/lib/hackathon/types";
import { eventStatus, mins, type Prize } from "@/lib/hackathon/hiring";
import { useMe } from "@/lib/hackathon/useMe";

type Event = {
  id: string;
  company: string;
  title: string;
  tagline: string | null;
  brief: string | null;
  objective: string;
  build_kind: string;
  prompt_limit: number;
  time_limit_seconds: number;
  open: boolean;
  starts_at: string | null;
  ends_at: string | null;
  prizes: Prize[];
  website: string | null;
  winners: string[];
  entrants: number;
  attempt: string | null;
  host: boolean;
};

function left(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s % 60}s`;
}

// A partner's public hackathon, in the same landing-page language as builds.
export default function EventPage() {
  const { code } = useParams<{ code: string }>();
  const me = useMe();
  const router = useRouter();
  const [ev, setEv] = useState<Event | null | undefined>(undefined);
  const [entries, setEntries] = useState<Build[]>([]);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (me.loading) return;
    (async () => {
      const { data } = await supabase.rpc("hx_event_public", { p_code: code });
      const row = ((data ?? []) as Event[])[0] ?? null;
      setEv(row);
      if (!row) return;
      const { data: bs } = await supabase
        .from("hx_builds")
        .select("*")
        .eq("hiring_id", row.id)
        .eq("hidden", false)
        .order("likes", { ascending: false })
        .limit(60);
      setEntries((bs ?? []) as Build[]);
    })();
  }, [code, me.loading, me.signedIn]);

  const status = ev ? eventStatus(ev, now) : "live";
  useEffect(() => {
    if (!ev || status === "ended") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [ev, status]);

  async function enter() {
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_hiring_start", {
      p_code: code,
    });
    if (err) {
      setBusy(false);
      return setError(errorText(err));
    }
    router.push(`${BASE}/h/${data as string}`);
  }

  async function share() {
    await navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  if (ev === undefined) {
    return (
      <>
        <Header me={me} />
        <main className="hx-page hx-lp">
          <div
            className="hx-card-ghost"
            style={{ height: 360, marginTop: 48 }}
          />
        </main>
      </>
    );
  }
  if (ev === null) {
    return (
      <>
        <Header me={me} />
        <main className="hx-page">
          <div className="hx-empty hx-empty-page">
            <h1>This hackathon isn&apos;t here</h1>
            <p className="muted">The link may be wrong.</p>
            <Link
              prefetch={false}
              className="btn btn-primary"
              href={`${BASE}/events`}
            >
              See all hackathons
            </Link>
          </div>
          <Footer />
        </main>
      </>
    );
  }

  const winners = ev.winners
    .map((uid) => entries.find((b) => b.user_id === uid))
    .filter(Boolean) as Build[];
  const clock =
    status === "upcoming" && ev.starts_at
      ? `Opens in ${left(Date.parse(ev.starts_at) - now)}`
      : status === "live" && ev.ends_at
        ? `${left(Date.parse(ev.ends_at) - now)} left`
        : status === "live"
          ? "Open now"
          : "Ended";

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-lp hx-ev">
        <Link prefetch={false} href={`${BASE}/events`} className="hx-back">
          ← All hackathons
        </Link>
        <section className="hx-lp-hero">
          <span className="hx-lp-kicker">
            {ev.company} presents
            <i className={`hx-ev-status ${status}`}>
              {status === "live"
                ? "● Live"
                : status === "upcoming"
                  ? "Upcoming"
                  : "Ended"}
            </i>
          </span>
          <h1>
            <span>{ev.title}</span>
            {ev.tagline && <span className="dim">{ev.tagline}</span>}
          </h1>
          <p className="hx-lp-sub">
            {ev.prompt_limit} prompts · {mins(ev.time_limit_seconds)} on the
            clock · build a{" "}
            {(KIND_LABEL[ev.build_kind] ?? "build").toLowerCase()} with AI.
            Hosted on BOFFO_.
          </p>
          <div className="hx-lp-actions">
            {ev.attempt ? (
              <button
                type="button"
                className="hx-lp-btn"
                onClick={() => router.push(`${BASE}/h/${ev.attempt}`)}
              >
                Go to your entry <small>→</small>
              </button>
            ) : status !== "live" ? null : me.signedIn ? (
              <button
                type="button"
                className="hx-lp-btn"
                disabled={busy}
                onClick={enter}
              >
                {busy ? "Starting…" : "Enter the hackathon"} <small>→</small>
              </button>
            ) : (
              <SignIn label="Sign in to enter" />
            )}
            {entries.length > 0 && (
              <a className="hx-lp-btn ghost" href="#entries">
                See entries
              </a>
            )}
            <button
              type="button"
              className="hx-lp-btn ghost icon"
              onClick={share}
              aria-label="Copy the link"
              title="Copy the link"
            >
              {copied ? "✓" : "↗"}
            </button>
          </div>
          {error && <p className="hx-err">{error}</p>}
          {ev.host && (
            <Link
              prefetch={false}
              className="hx-ev-host"
              href={`${BASE}/company?tab=events`}
            >
              You&apos;re hosting this · manage entries and winners →
            </Link>
          )}
        </section>

        <section className="hx-lp-stats" aria-label="At a glance">
          <div>
            <strong className={status === "live" ? "hx-green" : ""}>
              {clock}
            </strong>
            <span>
              {status === "upcoming"
                ? "Countdown"
                : status === "live"
                  ? "Time left"
                  : "Status"}
            </span>
          </div>
          <div>
            <strong>{count(ev.entrants)}</strong>
            <span>Entrants</span>
          </div>
          <div>
            <strong>{ev.prompt_limit}</strong>
            <span>Prompts</span>
          </div>
          <div>
            <strong>{mins(ev.time_limit_seconds)}</strong>
            <span>Each</span>
          </div>
          <div>
            <strong>{ev.prizes.length || "–"}</strong>
            <span>Prizes</span>
          </div>
          <div>
            <strong>{count(entries.reduce((s, b) => s + b.likes, 0))}</strong>
            <span>Votes cast</span>
          </div>
        </section>

        <section className="hx-lp-row">
          <div className="hx-lp-row-text">
            <span className="hx-lp-kicker">1.0 The challenge</span>
            <h2>
              One brief.
              <span className="dim"> Same prompts, same clock.</span>
            </h2>
            <p className="muted">
              {ev.brief ??
                `Everyone gets the same challenge from ${ev.company}. The clock starts when you do.`}
            </p>
            {ev.website && (
              <a
                className="hx-lp-btn ghost"
                href={ev.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                About {ev.company} ↗
              </a>
            )}
          </div>
          <div className="hx-lp-panel">
            <div className="hx-lp-bar">
              <span className="hx-window-dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <span className="hx-lp-url">challenge.md</span>
            </div>
            <p className="hx-ev-brief">{ev.objective}</p>
          </div>
        </section>

        {ev.prizes.length > 0 && (
          <section className="hx-lp-section">
            <div className="hx-lp-head">
              <span className="hx-lp-kicker">2.0 Prizes</span>
              <h2>What&apos;s on the line</h2>
            </div>
            <div className="hx-ev-prizes">
              {ev.prizes.map((p, i) => (
                <div key={i} className={`hx-ev-prize p-${i + 1}`}>
                  <span>{p.place}</span>
                  <strong>{p.reward}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {winners.length > 0 && (
          <section className="hx-lp-section">
            <div className="hx-lp-head">
              <span className="hx-lp-kicker">Winners</span>
              <h2>🏆 Picked by {ev.company}</h2>
            </div>
            <EntryGrid list={winners} winners={ev.winners} />
          </section>
        )}

        <section className="hx-lp-section" id="entries">
          <div className="hx-lp-head">
            <span className="hx-lp-kicker">
              {ev.prizes.length ? "3.0" : "2.0"} Entries
            </span>
            <h2>
              {entries.length
                ? `${entries.length} ${entries.length === 1 ? "entry" : "entries"}, ranked by votes`
                : "No entries yet"}
            </h2>
            {!entries.length && (
              <p className="muted">
                {status === "upcoming"
                  ? "Entries open when the hackathon does."
                  : "Be the first to enter."}
              </p>
            )}
          </div>
          {entries.length > 0 && (
            <EntryGrid list={entries} winners={ev.winners} />
          )}
        </section>
        <Footer />
      </main>
    </>
  );
}

function EntryGrid({ list, winners }: { list: Build[]; winners: string[] }) {
  return (
    <div className="hx-ev-grid">
      {list.map((b, i) => (
        <Link
          prefetch={false}
          key={b.id}
          href={`${BASE}/b/${b.id}`}
          className="hx-pf-card"
        >
          <span className="hx-pf-card-thumb">
            <Thumb html={b.html} title={`${b.display_name}'s entry`} />
            <span className="hx-ev-rank">
              {winners.includes(b.user_id) ? "🏆" : `#${i + 1}`}
            </span>
          </span>
          <span className="hx-pf-card-text">
            <strong>{b.display_name}</strong>
            <span className="hx-pf-card-stats">
              <span>▲ {count(b.likes)}</span>
              <span className="hx-green">$1 × {count(b.paid ?? 0)}</span>
              <span>🔥 {count(b.pumps ?? 0)}</span>
              <span>{b.prompts.length} prompts</span>
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
