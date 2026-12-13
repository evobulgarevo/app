"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import { Footer } from "@/components/hackathon/Chrome";
import { Cup, Trophy } from "@/components/hackathon/Shapes";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count, errorText } from "@/lib/hackathon/format";
import type { Leader } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

// Players ranked by the votes their builds received. The top three stand on a podium.
export default function Leaderboard() {
  const me = useMe();
  const [rows, setRows] = useState<Leader[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .rpc("hx_leaderboard", { p_limit: 100 })
      .then(({ data, error: err }) => {
        if (err) setError(errorText(err));
        setRows(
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
  }, []);

  const podium = (rows ?? []).slice(0, 3);
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as Leader[];

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-board-page">
        <header className="hx-board-head">
          <span className="hx-kicker">Leaderboard</span>
          <h1>Hall of builders</h1>
          <p className="muted">
            Ranked by the votes their builds received. Win a 1v1 or a custom
            game to collect cups.
          </p>
        </header>

        {error && <p className="hx-err">{error}</p>}

        {rows === null ? (
          <div className="hx-podium" aria-busy>
            {[2, 1, 3].map((i) => (
              <div key={i} className={`hx-podium-spot p${i} is-ghost`} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="hx-empty">
            <p className="muted">
              No builds yet. Play a game and claim the top spot.
            </p>
            <Link className="btn btn-primary" href={BASE}>
              Play now
            </Link>
          </div>
        ) : (
          <>
            <div className="hx-podium">
              {order.map((r) => {
                const place = (rows.indexOf(r) + 1) as 1 | 2 | 3;
                return (
                  <Link
                    key={r.user_id}
                    href={`${BASE}/u/${r.user_id}`}
                    className={`hx-podium-spot p${place}`}
                  >
                    <Trophy tier={place} size={place === 1 ? 96 : 76} />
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
                    <span className="muted small">
                      {r.builds} {r.builds === 1 ? "build" : "builds"} ·{" "}
                      {r.wins} {r.wins === 1 ? "win" : "wins"}
                    </span>
                    <span className="hx-podium-step" aria-hidden>
                      {place}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="hx-board">
              <div className="hx-board-row hx-board-th" aria-hidden>
                <span>#</span>
                <span>Builder</span>
                <span>Votes</span>
                <span>Builds</span>
                <span>Wins</span>
                <span>Would use</span>
              </div>
              {rows.map((r, i) => (
                <Link
                  key={r.user_id}
                  href={`${BASE}/u/${r.user_id}`}
                  className={`hx-board-row ${r.user_id === me.id ? "is-me" : ""} ${i < 3 ? `top-${i + 1}` : ""}`}
                >
                  <span className="hx-board-rank">
                    {i < 3 ? (
                      <Trophy tier={(i + 1) as 1 | 2 | 3} size={28} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="hx-board-name">
                    <span className="hx-avatar">
                      {r.display_name.slice(0, 1).toUpperCase()}
                    </span>
                    <span>{r.display_name}</span>
                    {r.user_id === me.id && <span className="hx-you">You</span>}
                    {r.wins > 0 && (
                      <span
                        className="hx-cups"
                        title={`${r.wins} ${r.wins === 1 ? "win" : "wins"}`}
                      >
                        {Array.from({ length: Math.min(r.wins, 5) }, (_, k) => (
                          <Cup key={k} />
                        ))}
                        {r.wins > 5 && <span>+{r.wins - 5}</span>}
                      </span>
                    )}
                  </span>
                  <span className="hx-board-num strong">{count(r.votes)}</span>
                  <span className="hx-board-num">{r.builds}</span>
                  <span className="hx-board-num">{r.wins}</span>
                  <span className="hx-board-num">{count(r.interest)}</span>
                </Link>
              ))}
            </div>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
