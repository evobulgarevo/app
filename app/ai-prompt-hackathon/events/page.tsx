"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count } from "@/lib/hackathon/format";
import { KIND_LABEL } from "@/lib/hackathon/types";
import { eventStatus, type Prize } from "@/lib/hackathon/hiring";
import { useMe } from "@/lib/hackathon/useMe";
import Wire from "@/components/hackathon/Wire";

type Row = {
  code: string;
  company: string;
  title: string;
  tagline: string | null;
  build_kind: string;
  starts_at: string | null;
  ends_at: string | null;
  prizes: Prize[];
  entrants: number;
  open: boolean;
};

// Hackathons hosted by partners: organisers, sponsors, schools, communities.
export default function EventsPage() {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    supabase
      .rpc("hx_events_list", { p_limit: 60 })
      .then(({ data }) => setRows((data ?? []) as Row[]));
  }, []);

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-lp">
        <section className="hx-lp-hero">
          <Wire planes={3} className="hx-wire-hero" />
          <span className="hx-lp-kicker">Hackathons</span>
          <h1>
            <span>Hackathons, hosted by partners.</span>
            <span className="dim">Enter with one link.</span>
          </h1>
          <p className="hx-lp-sub">
            Real challenges from companies and communities, with prizes. Same
            prompts, same clock, public entries.
          </p>
          <div className="hx-lp-actions">
            <Link
              prefetch={false}
              className="hx-lp-btn ghost"
              href={`${BASE}/company?tab=events`}
            >
              Host a hackathon
            </Link>
          </div>
        </section>

        {rows === null ? (
          <div className="hx-card-ghost" style={{ height: 220 }} />
        ) : rows.length === 0 ? (
          <div className="hx-empty">
            <h2>No hackathons yet</h2>
            <p className="muted">Be the first partner to host one.</p>
            <Link
              prefetch={false}
              className="btn btn-primary"
              href={`${BASE}/company?tab=events`}
            >
              Host a hackathon
            </Link>
          </div>
        ) : (
          <div className="hx-ev-list">
            {rows.map((r) => {
              const s = eventStatus(r);
              return (
                <Link
                  prefetch={false}
                  key={r.code}
                  href={`${BASE}/e/${r.code}`}
                  className={`hx-ev-card ${s}`}
                >
                  <span className="hx-lp-kicker">
                    {r.company}
                    <i className={`hx-ev-status ${s}`}>
                      {s === "live"
                        ? "● Live"
                        : s === "upcoming"
                          ? "Upcoming"
                          : "Ended"}
                    </i>
                  </span>
                  <strong>{r.title}</strong>
                  {r.tagline && <span className="muted">{r.tagline}</span>}
                  <span className="hx-ev-card-meta">
                    <span>{KIND_LABEL[r.build_kind] ?? "Build"}</span>
                    <span>{count(r.entrants)} entrants</span>
                    {r.prizes?.[0]?.reward && (
                      <span>🏆 {r.prizes[0].reward}</span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
        <Footer />
      </main>
    </>
  );
}
