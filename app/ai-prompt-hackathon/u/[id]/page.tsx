"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import { BuildGrid } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { Cup, Trophy } from "@/components/hackathon/Shapes";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count } from "@/lib/hackathon/format";
import type { Leader } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

type Stats = {
  name: string;
  votes: number;
  builds: number;
  wins: number;
  interest: number;
  views: number;
  rank: number | null;
};

// A builder's page: who they are, how their builds are doing, and every build.
export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const mine = me.signedIn && me.id === id;
  const [stats, setStats] = useState<Stats | null>(null);
  const [sort, setSort] = useState<"top" | "new">("new");

  useEffect(() => {
    if (me.loading) return;
    let stop = false;
    (async () => {
      const [{ data: board }, { data: builds }] = await Promise.all([
        supabase.rpc("hx_leaderboard", { p_limit: 200 }),
        supabase
          .from("hx_builds")
          .select(
            "display_name, likes, interest, views, place, players, hidden",
          )
          .eq("user_id", id),
      ]);
      if (stop) return;
      const list = (builds ?? []) as {
        display_name: string;
        likes: number;
        interest: number;
        views: number;
        place: number | null;
        players: number;
        hidden: boolean;
      }[];
      const seen = list.filter((b) => !b.hidden || mine);
      const row = ((board ?? []) as Leader[]).find((r) => r.user_id === id);
      setStats({
        name:
          row?.display_name ??
          list[0]?.display_name ??
          (mine ? me.name : "Builder"),
        votes: seen.reduce((s, b) => s + b.likes, 0),
        builds: seen.length,
        wins: seen.filter((b) => b.place === 1 && b.players > 1).length,
        interest: seen.reduce((s, b) => s + b.interest, 0),
        views: seen.reduce((s, b) => s + (b.views ?? 0), 0),
        rank: row ? Number(row.rank) : null,
      });
    })();
    return () => {
      stop = true;
    };
  }, [id, me.loading, mine, me.name]);

  const tier =
    stats?.rank && stats.rank <= 3 ? (stats.rank as 1 | 2 | 3) : null;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-profile-page">
        <header className="hx-profile-head">
          <span
            className={`hx-avatar hx-avatar-xl ${tier ? `ring-${tier}` : ""}`}
          >
            {(stats?.name ?? " ").slice(0, 1).toUpperCase()}
          </span>
          <div className="hx-profile-id">
            <span className="hx-kicker">
              {mine ? "Your profile" : "Builder"}
            </span>
            <h1>
              {stats?.name ?? "…"}
              {tier === 1 && <span className="hx-champ">Champion</span>}
            </h1>
            <div className="hx-profile-stats">
              <span>
                <strong>{stats?.rank ? `#${stats.rank}` : "–"}</strong> rank
              </span>
              <span>
                <strong>{count(stats?.votes ?? 0)}</strong> votes
              </span>
              <span>
                <strong>{stats?.builds ?? 0}</strong> builds
              </span>
              <span>
                <strong>{count(stats?.views ?? 0)}</strong> views
              </span>
              <span>
                <strong>{count(stats?.interest ?? 0)}</strong> would use
              </span>
            </div>
          </div>
          {(tier || (stats?.wins ?? 0) > 0) && (
            <div className="hx-shelf" aria-label="Trophies">
              {tier && (
                <span className="hx-shelf-item">
                  <Trophy tier={tier} size={64} />
                  <span>
                    {tier === 1
                      ? "No. 1 builder"
                      : tier === 2
                        ? "No. 2 builder"
                        : "No. 3 builder"}
                  </span>
                </span>
              )}
              {(stats?.wins ?? 0) > 0 && (
                <span className="hx-shelf-item">
                  <span className="hx-shelf-cups">
                    {Array.from(
                      { length: Math.min(stats!.wins, 4) },
                      (_, k) => (
                        <Cup key={k} size={22} />
                      ),
                    )}
                  </span>
                  <span>
                    {stats!.wins} {stats!.wins === 1 ? "game won" : "games won"}
                  </span>
                </span>
              )}
            </div>
          )}
        </header>

        <div className="hx-chips-bar">
          <span className="hx-section-label">
            {mine ? "Your builds" : "Builds"}
          </span>
          <div className="hx-tabs" role="tablist" aria-label="Sort">
            {(["new", "top"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={sort === s}
                onClick={() => setSort(s)}
              >
                {s === "new" ? "Latest" : "Most voted"}
              </button>
            ))}
          </div>
        </div>

        {me.loading ? null : (
          <BuildGrid
            key={`${id}-${sort}`}
            sort={sort}
            userId={id}
            pageSize={18}
            paged
            meId={me.signedIn ? me.id : null}
            empty={
              mine ? (
                <>
                  <p className="muted">
                    No builds yet. Finish a game and it shows up here.
                  </p>
                  <Link className="btn btn-primary" href={BASE}>
                    Play now
                  </Link>
                </>
              ) : (
                <p className="muted">No public builds yet.</p>
              )
            }
          />
        )}
        <Footer />
      </main>
    </>
  );
}
