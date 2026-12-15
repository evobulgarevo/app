"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Header from "@/components/hackathon/Header";
import { Footer } from "@/components/hackathon/Chrome";
import { Cup, Trophy } from "@/components/hackathon/Shapes";
import {
  HONOUR_GUIDE,
  HonourChip,
  HonourRow,
} from "@/components/hackathon/Honours";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count, errorText } from "@/lib/hackathon/format";
import {
  honoursFor,
  withSamples,
  type BoardRow,
} from "@/lib/hackathon/honours";
import type { Leader, WeekChampion } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";
import Wire from "@/components/hackathon/Wire";

// Players ranked by the votes their builds received. The top three stand on a podium.
const WEEK = 7 * 86400000;

/** Monday 00:00 UTC of the week `ago` weeks before this one. */
function weekStart(ago: number): Date {
  const now = new Date();
  const d = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dow = (new Date(d).getUTCDay() + 6) % 7;
  return new Date(d - dow * 86400000 - ago * WEEK);
}

function weekLabel(start: Date): string {
  const end = new Date(start.getTime() + WEEK - 1);
  const f = (d: Date, month: boolean) =>
    d.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: month ? "short" : undefined,
      day: "numeric",
    });
  return `${f(start, true)} – ${f(end, start.getUTCMonth() !== end.getUTCMonth())}`;
}

function weekNumber(start: Date): number {
  const jan1 = Date.UTC(start.getUTCFullYear(), 0, 1);
  return Math.ceil(
    ((start.getTime() - jan1) / 86400000 + new Date(jan1).getUTCDay() + 1) / 7,
  );
}

function timeLeft(ms: number): string {
  const h = Math.max(0, Math.floor(ms / 3600000));
  return h >= 24
    ? `${Math.floor(h / 24)}d ${h % 24}h`
    : `${h}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

// "all" for all time, or how many weeks ago (0 = this week).
type Period = "all" | number;

export default function Leaderboard() {
  const me = useMe();
  const [period, setPeriod] = useState<Period>(0);
  const [real, setReal] = useState<Leader[] | null>(null);
  const [champs, setChamps] = useState<WeekChampion[]>([]);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    supabase.rpc("hx_weekly_champions", { p_weeks: 12 }).then(({ data }) =>
      setChamps(
        ((data ?? []) as WeekChampion[]).map((c) => ({
          ...c,
          votes: Number(c.votes),
          builds: Number(c.builds),
        })),
      ),
    );
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setReal(null);
    const q =
      period === "all"
        ? supabase.rpc("hx_leaderboard", { p_limit: 100 })
        : supabase.rpc("hx_leaderboard_week", {
            p_start: weekStart(period).toISOString(),
            p_limit: 100,
          });
    q.then(({ data, error: err }) => {
      if (err) setError(errorText(err));
      setReal(
        ((data ?? []) as Leader[]).map((r) => ({
          ...r,
          votes: Number(r.votes),
          builds: Number(r.builds),
          wins: Number(r.wins),
          interest: Number(r.interest),
          rank: Number(r.rank),
        })),
      );
    });
  }, [period]);

  const start = period === "all" ? null : weekStart(period);
  const live = period === 0;
  const ends = weekStart(0).getTime() + WEEK;

  const rows = useMemo(() => (real ? withSamples(real) : null), [real]);
  const podium = (rows ?? []).slice(0, 3);
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as BoardRow[];
  const mine = rows?.find((r) => r.user_id === me.id);
  const totals = (rows ?? []).reduce(
    (s, r) => ({ votes: s.votes + r.votes, builds: s.builds + r.builds }),
    { votes: 0, builds: 0 },
  );

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-board-page">
        <header className="hx-board-head">
          <Wire planes={4} hot={0} className="hx-wire-hero" />
          <span className="hx-kicker">
            {start
              ? `Leaderboard · Week ${weekNumber(start)} · ${weekLabel(start)}`
              : "Leaderboard · All time"}
          </span>
          <h1>
            {live
              ? "This week's race"
              : start
                ? "Week champion"
                : "Hall of builders"}
          </h1>
          <p className="muted">
            {live
              ? "Every week has its own champion. Votes on builds published this week count."
              : start
                ? `The final standings for ${weekLabel(start)}.`
                : "Every vote ever cast, across every week."}
          </p>
          {live && (
            <span className="hx-week-clock">
              <span className="hx-live-dot" aria-hidden /> Champion crowned in{" "}
              <strong>{timeLeft(ends - now)}</strong>
            </span>
          )}
          <div
            className="hx-tabs hx-week-tabs"
            role="tablist"
            aria-label="Period"
          >
            {([0, 1, "all"] as Period[]).map((p) => (
              <button
                key={String(p)}
                type="button"
                role="tab"
                aria-selected={period === p}
                onClick={() => setPeriod(p)}
              >
                {p === 0 ? "This week" : p === 1 ? "Last week" : "All time"}
              </button>
            ))}
            {typeof period === "number" && period > 1 && (
              <button type="button" role="tab" aria-selected>
                {weekLabel(weekStart(period))}
              </button>
            )}
          </div>
          {rows && (
            <div className="hx-board-totals">
              <span>
                <strong>{rows.length}</strong> builders
              </span>
              <span>
                <strong>{count(totals.builds)}</strong> builds
              </span>
              <span>
                <strong>{count(totals.votes)}</strong> votes cast
              </span>
            </div>
          )}
        </header>

        {error && <p className="hx-err">{error}</p>}

        {rows === null ? (
          <div className="hx-podium" aria-busy>
            {[2, 1, 3].map((i) => (
              <div key={i} className={`hx-podium-spot p${i} is-ghost`} />
            ))}
          </div>
        ) : (
          <>
            {rows.length === 0 && (
              <p className="hx-week-empty muted">
                No builds published in this week yet. Finish a game and you
                could take the crown.
              </p>
            )}
            <div className="hx-podium">
              {order.map((r) => {
                const place = (rows.indexOf(r) + 1) as 1 | 2 | 3;
                const body = (
                  <>
                    {place === 1 && (
                      <span className="hx-podium-rays" aria-hidden />
                    )}
                    <Trophy tier={place} size={place === 1 ? 96 : 72} />
                    <span className={`hx-avatar hx-avatar-lg ring-${place}`}>
                      {r.display_name.slice(0, 1).toUpperCase()}
                    </span>
                    <strong className="hx-podium-name">
                      {r.display_name}
                      {r.user_id === me.id && (
                        <span className="hx-you">You</span>
                      )}
                    </strong>
                    <span className="hx-podium-votes">
                      {count(r.votes)} <span>votes</span>
                    </span>
                    <span className="hx-podium-meta">
                      <span>
                        {r.builds} {r.builds === 1 ? "build" : "builds"}
                      </span>
                      {r.wins > 0 && (
                        <span className="hx-cups">
                          <Cup size={12} /> {r.wins}
                        </span>
                      )}
                    </span>
                    <span className="hx-podium-step" aria-hidden>
                      {place}
                    </span>
                  </>
                );
                return r.sample ? (
                  <div key={r.user_id} className={`hx-podium-spot p${place}`}>
                    {body}
                  </div>
                ) : (
                  <Link
                    prefetch={false}
                    key={r.user_id}
                    href={`${BASE}/u/${r.user_id}`}
                    className={`hx-podium-spot p${place}`}
                  >
                    {body}
                  </Link>
                );
              })}
            </div>

            {me.signedIn && (
              <div className="hx-standing">
                {mine ? (
                  <>
                    <span className="hx-standing-rank">#{mine.rank}</span>
                    <span className="grow">
                      <strong>Your standing</strong>
                      <span className="muted small">
                        {count(mine.votes)} votes · {mine.builds} builds ·{" "}
                        {mine.wins} wins
                        {mine.rank > 1 && rows[mine.rank - 2]
                          ? ` · ${rows[mine.rank - 2].votes - mine.votes + 1} votes to pass ${rows[mine.rank - 2].display_name}`
                          : ""}
                      </span>
                    </span>
                    <HonourRow list={honoursFor(mine)} />
                  </>
                ) : (
                  <>
                    <span className="hx-standing-rank">–</span>
                    <span className="grow">
                      <strong>You are not on the board yet</strong>
                      <span className="muted small">
                        Finish a game to publish a build, then collect votes.
                      </span>
                    </span>
                  </>
                )}
                <Link
                  prefetch={false}
                  className="btn btn-primary btn-small"
                  href={BASE}
                >
                  Play now →
                </Link>
              </div>
            )}

            <div className="hx-board">
              <div className="hx-board-row hx-board-th" aria-hidden>
                <span>#</span>
                <span>Builder</span>
                <span>Votes</span>
                <span>Builds</span>
                <span>Wins</span>
                <span>Would pay $1</span>
              </div>
              {rows.map((r, i) => {
                const cells = (
                  <>
                    <span className="hx-board-rank">
                      {i < 3 ? (
                        <Trophy tier={(i + 1) as 1 | 2 | 3} size={28} />
                      ) : (
                        r.rank
                      )}
                    </span>
                    <span className="hx-board-name">
                      <span
                        className={`hx-avatar ${i < 3 ? `ring-sm-${i + 1}` : ""}`}
                      >
                        {r.display_name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="hx-board-who">{r.display_name}</span>
                      {r.user_id === me.id && (
                        <span className="hx-you">You</span>
                      )}
                      <HonourRow
                        list={honoursFor(r).filter(
                          (h) => !["champ", "silver", "bronze"].includes(h.key),
                        )}
                        max={3}
                        compact
                      />
                    </span>
                    <span className="hx-board-num strong">
                      {count(r.votes)}
                    </span>
                    <span className="hx-board-num">{r.builds}</span>
                    <span className="hx-board-num">{r.wins}</span>
                    <span className="hx-board-num">{count(r.interest)}</span>
                  </>
                );
                const cls = `hx-board-row ${r.user_id === me.id ? "is-me" : ""} ${i < 3 ? `top-${i + 1}` : ""}`;
                return r.sample ? (
                  <div key={r.user_id} className={cls}>
                    {cells}
                  </div>
                ) : (
                  <Link
                    prefetch={false}
                    key={r.user_id}
                    href={`${BASE}/u/${r.user_id}`}
                    className={cls}
                  >
                    {cells}
                  </Link>
                );
              })}
            </div>

            {champs.length > 0 && (
              <section className="hx-champs">
                <div className="hx-champs-head">
                  <span className="hx-kicker">Weekly champions</span>
                  <h2>One crown a week</h2>
                </div>
                <div className="hx-champs-row">
                  {champs.map((c) => {
                    const s = new Date(c.week_start);
                    const ago = Math.round(
                      (weekStart(0).getTime() - s.getTime()) / WEEK,
                    );
                    return (
                      <button
                        key={c.week_start}
                        type="button"
                        className={`hx-champ ${period === ago ? "is-on" : ""}`}
                        onClick={() => setPeriod(ago)}
                      >
                        <span className="hx-champ-week">
                          Week {weekNumber(s)} · {weekLabel(s)}
                        </span>
                        <span className="hx-champ-who">
                          <span className="hx-avatar ring-1">
                            {c.display_name.slice(0, 1).toUpperCase()}
                          </span>
                          <span>
                            <strong>{c.display_name}</strong>
                            <small>{count(c.votes)} votes</small>
                          </span>
                          <Trophy tier={1} size={30} />
                        </span>
                        {c.top_title && (
                          <span className="hx-champ-build">{c.top_title}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="hx-guide">
              <span className="hx-kicker">Honours</span>
              <div className="hx-guide-grid">
                {HONOUR_GUIDE.map((h) => (
                  <div key={h.key} className="hx-guide-item">
                    <HonourChip h={h} />
                    <span className="muted small">{h.hint}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
