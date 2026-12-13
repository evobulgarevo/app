"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BASE } from "@/lib/hackathon/base";
import { ago, count } from "@/lib/hackathon/format";
import { KIND_LABEL, type Build } from "@/lib/hackathon/types";
import { useBuilds, type FeedSort } from "@/lib/hackathon/useBuilds";

/** A built page, run safely: scripts work, but it cannot touch BOFFO_ or the visitor's sign-in. */
export function BuildFrame({
  html,
  title,
  className,
}: {
  html: string;
  title: string;
  className?: string;
}) {
  return (
    <iframe
      className={className ?? "hx-frame"}
      title={title}
      sandbox="allow-scripts"
      srcDoc={html}
    />
  );
}

/** A small live preview, drawn at desktop size and scaled down. Only runs while on screen. */
export function Thumb({ html, title }: { html: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const [live, setLive] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setScale(e.contentRect.width / 1280),
    );
    let idle = 0;
    const later = (cb: () => void) =>
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(cb, { timeout: 400 })
        : window.setTimeout(cb, 120);
    const cancel = (n: number) =>
      typeof window.cancelIdleCallback === "function"
        ? window.cancelIdleCallback(n)
        : window.clearTimeout(n);
    // Start the preview when it nears the screen, once the browser has a spare moment;
    // stop it only when it is far away, so scrolling back and forth does not reload it.
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return cancel(idle);
        idle = later(() => setLive(true));
      },
      { rootMargin: "300px" },
    );
    const far = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) return;
        setLive(false);
        setLoaded(false);
      },
      { rootMargin: "1600px" },
    );
    ro.observe(el);
    near.observe(el);
    far.observe(el);
    return () => {
      cancel(idle);
      ro.disconnect();
      near.disconnect();
      far.disconnect();
    };
  }, []);

  return (
    <div ref={box} className={`hx-thumb ${loaded ? "is-loaded" : ""}`}>
      {live && (
        <iframe
          title={title}
          sandbox="allow-scripts"
          srcDoc={html}
          tabIndex={-1}
          aria-hidden
          scrolling="no"
          loading="lazy"
          onLoad={() => setLoaded(true)}
          style={{ zoom: scale }}
        />
      )}
    </div>
  );
}

export function badge(b: Build): string {
  if (b.practice) return "Practice";
  if (b.place === 1) return b.players > 1 ? "🥇 Winner" : "";
  if (b.place === 2) return "🥈 2nd";
  if (b.place === 3) return "🥉 3rd";
  return "";
}

export function VoteButton(props: {
  b: Build;
  voted: boolean;
  mine: boolean;
  signedIn: boolean;
  onVote: () => void;
}) {
  const { b, voted, mine, signedIn } = props;
  return (
    <button
      type="button"
      className={`hx-vote ${voted ? "on" : ""}`}
      disabled={mine || !signedIn}
      title={
        mine
          ? "Your build"
          : signedIn
            ? voted
              ? "Take your vote back"
              : "Vote for this build"
            : "Sign in to vote"
      }
      aria-pressed={voted}
      onClick={(e) => {
        e.stopPropagation();
        props.onVote();
      }}
    >
      <span aria-hidden>▲</span> {b.likes}
    </button>
  );
}

export function BuildCard(props: {
  b: Build;
  voted: boolean;
  meId: string | null;
  onVote: () => void;
}) {
  const { b, voted, meId } = props;
  const tag = badge(b);
  return (
    <article
      className={`hx-card ${b.hidden ? "is-hidden" : ""} ${b.place === 1 && b.players > 1 ? "is-winner" : ""} ${b.likes >= 5 ? "is-hot" : ""}`}
    >
      <Link
        prefetch={false}
        href={`${BASE}/b/${b.id}`}
        className="hx-card-open"
        aria-label={`Open ${b.display_name}'s build`}
      >
        {b.html ? (
          <Thumb html={b.html} title={`${b.display_name}'s build`} />
        ) : (
          <span className="hx-thumb hx-thumb-link">
            <span aria-hidden>↗</span>
            {(b.external_url ?? "").replace(/^https?:\/\//, "").replace(/\/.*$/, "")}
          </span>
        )}
        <span className="hx-card-chip">
          {KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}
        </span>
        {tag ? (
          <span className="hx-card-tag">{tag}</span>
        ) : b.likes >= 5 ? (
          <span className="hx-card-tag is-hot">▲ Top voted</span>
        ) : null}
      </Link>
      <div className="hx-card-body">
        <Link
          prefetch={false}
          href={`${BASE}/u/${b.user_id}`}
          className="hx-avatar"
          title={b.display_name}
        >
          {b.display_name.slice(0, 1).toUpperCase()}
        </Link>
        <div className="hx-card-text">
          <Link
            prefetch={false}
            href={`${BASE}/b/${b.id}`}
            className="hx-card-title"
            title={b.objective ?? ""}
          >
            {b.objective ?? "Untitled build"}
          </Link>
          <span className="hx-card-sub">
            <Link prefetch={false} href={`${BASE}/u/${b.user_id}`}>
              {b.display_name}
            </Link>
            {b.hidden ? " · hidden" : ""}
          </span>
          <span className="hx-card-sub">
            {count(b.views ?? 0)} views · {ago(b.created_at)}
            {b.comments ? ` · ${b.comments} comments` : ""}
          </span>
        </div>
        <VoteButton
          b={b}
          voted={voted}
          mine={b.user_id === meId}
          signedIn={!!meId}
          onVote={props.onVote}
        />
      </div>
    </article>
  );
}

/** A grid of builds from the feed, with voting wired up. Each card opens the build's page. */
export function BuildGrid(props: {
  sort: FeedSort;
  pageSize: number;
  meId: string | null;
  kind?: string;
  q?: string;
  userId?: string;
  paged?: boolean;
  empty: React.ReactNode;
}) {
  const { sort, pageSize, meId } = props;
  const feed = useBuilds({
    sort,
    pageSize,
    meId,
    kind: props.kind,
    q: props.q,
    userId: props.userId,
  });

  if (feed.loading && feed.builds.length === 0) {
    return (
      <div className="hx-grid" aria-busy>
        {Array.from({ length: Math.min(pageSize, 6) }, (_, i) => (
          <div key={i} className="hx-card hx-card-ghost" />
        ))}
      </div>
    );
  }

  return (
    <>
      {feed.error && <p className="hx-err">{feed.error}</p>}
      {feed.builds.length === 0 ? (
        <div className="hx-empty">{props.empty}</div>
      ) : (
        <div className="hx-grid">
          {feed.builds.map((b) => (
            <BuildCard
              key={b.id}
              b={b}
              voted={feed.voted.has(b.id)}
              meId={meId}
              onVote={() => feed.toggleVote(b)}
            />
          ))}
        </div>
      )}
      {props.paged && feed.hasMore && (
        <div className="hx-more">
          <button
            type="button"
            className="btn"
            disabled={feed.loading}
            onClick={feed.loadMore}
          >
            {feed.loading ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}
