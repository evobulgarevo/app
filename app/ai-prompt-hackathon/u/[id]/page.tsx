"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import { BuildGrid, Thumb } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { Cup, Trophy } from "@/components/hackathon/Shapes";
import { HonourRow } from "@/components/hackathon/Honours";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count } from "@/lib/hackathon/format";
import { honoursFor, withSamples } from "@/lib/hackathon/honours";
import type { Build, Leader } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

type Stats = {
  name: string;
  votes: number;
  builds: number;
  wins: number;
  interest: number;
  views: number;
  rank: number | null;
  of: number;
  best: Build | null;
};

// A builder's page: a cover, their honours and numbers, their best build, then every build.
export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const mine = me.signedIn && me.id === id;
  const [stats, setStats] = useState<Stats | null>(null);
  const [sort, setSort] = useState<"top" | "new">("new");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (me.loading) return;
    let stop = false;
    (async () => {
      const [{ data: board }, { data: builds }] = await Promise.all([
        supabase.rpc("hx_leaderboard", { p_limit: 200 }),
        supabase
          .from("hx_builds")
          .select("*")
          .eq("user_id", id)
          .order("likes", { ascending: false }),
      ]);
      if (stop) return;
      const list = ((builds ?? []) as Build[]).filter((b) => !b.hidden || mine);
      const ranked = withSamples(
        ((board ?? []) as Leader[]).map((r) => ({
          ...r,
          votes: Number(r.votes),
          builds: Number(r.builds),
          wins: Number(r.wins),
          interest: Number(r.interest),
        })),
      );
      const row = ranked.find((r) => r.user_id === id);
      setStats({
        name:
          row?.display_name ??
          list[0]?.display_name ??
          (mine ? me.name : "Builder"),
        votes: list.reduce((s, b) => s + b.likes, 0),
        builds: list.length,
        wins: list.filter((b) => b.place === 1 && b.players > 1).length,
        interest: list.reduce((s, b) => s + b.interest, 0),
        views: list.reduce((s, b) => s + (b.views ?? 0), 0),
        rank: row?.rank ?? null,
        of: ranked.length,
        best: list.find((b) => !b.hidden) ?? null,
      });
    })();
    return () => {
      stop = true;
    };
  }, [id, me.loading, mine, me.name]);

  const tier =
    stats?.rank && stats.rank <= 3 ? (stats.rank as 1 | 2 | 3) : null;
  const honours = stats ? honoursFor(stats) : [];

  async function shareProfile() {
    await navigator.clipboard
      .writeText(`${window.location.origin}${BASE}/u/${id}`)
      .catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-profile-page">
        <section className={`hx-profile-cover ${tier ? `tier-${tier}` : ""}`}>
          <div className="hx-profile-cover-art" aria-hidden />
          <div className="hx-profile-top">
            <span
              className={`hx-avatar hx-avatar-xl ${tier ? `ring-${tier}` : ""}`}
            >
              {(stats?.name ?? " ").slice(0, 1).toUpperCase()}
            </span>
            <div className="hx-profile-id">
              <span className="hx-kicker">
                {mine ? "Your profile" : "Builder"}
              </span>
              <h1>{stats?.name ?? "…"}</h1>
              <HonourRow list={honours} max={5} />
            </div>
            <div className="hx-profile-actions">
              <button
                type="button"
                className="btn btn-small"
                onClick={shareProfile}
              >
                {copied ? "Link copied ✓" : "Share profile"}
              </button>
              {mine && (
                <Link
                  prefetch={false}
                  className="btn btn-primary btn-small"
                  href={BASE}
                >
                  Play to climb →
                </Link>
              )}
            </div>
          </div>
        </section>

        <div className="hx-profile-tiles">
          <div className={`hx-tile ${tier ? `tile-${tier}` : ""}`}>
            <span className="hx-tile-label">Rank</span>
            <strong>{stats?.rank ? `#${stats.rank}` : "–"}</strong>
            <span className="muted small">
              {stats?.rank ? `of ${stats.of} builders` : "Not ranked yet"}
            </span>
          </div>
          <div className="hx-tile">
            <span className="hx-tile-label">Votes</span>
            <strong>{count(stats?.votes ?? 0)}</strong>
            <span className="muted small">across all builds</span>
          </div>
          <div className="hx-tile">
            <span className="hx-tile-label">Builds</span>
            <strong>{stats?.builds ?? 0}</strong>
            <span className="muted small">
              {count(stats?.views ?? 0)} views
            </span>
          </div>
          <div className="hx-tile">
            <span className="hx-tile-label">Would pay $1</span>
            <strong>{count(stats?.interest ?? 0)}</strong>
            <span className="muted small">demand signals</span>
          </div>
          <div className="hx-tile hx-tile-shelf">
            <span className="hx-tile-label">Trophies</span>
            <span className="hx-shelf-row">
              {tier && <Trophy tier={tier} size={44} />}
              {Array.from({ length: Math.min(stats?.wins ?? 0, 4) }, (_, k) => (
                <Cup key={k} size={22} />
              ))}
              {!tier && !(stats?.wins ?? 0) && (
                <span className="muted small">Win a game to earn one</span>
              )}
            </span>
            <span className="muted small">
              {stats?.wins ?? 0} {stats?.wins === 1 ? "game won" : "games won"}
            </span>
          </div>
        </div>

        {stats?.best && (
          <Link
            prefetch={false}
            href={`${BASE}/b/${stats.best.id}`}
            className="hx-spotlight"
          >
            <span className="hx-spotlight-thumb">
              <Thumb
                html={stats.best.html}
                title={stats.best.objective ?? "Best build"}
              />
            </span>
            <span className="hx-spotlight-text">
              <span className="hx-kicker">Best build</span>
              <strong>{stats.best.objective ?? "Untitled build"}</strong>
              <span className="muted small">
                ▲ {stats.best.likes} votes · {count(stats.best.views)} views ·{" "}
                {stats.best.interest} would pay $1
              </span>
              <span className="hx-card-cta">Open build →</span>
            </span>
          </Link>
        )}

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
                  <Link
                    prefetch={false}
                    className="btn btn-primary"
                    href={BASE}
                  >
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
