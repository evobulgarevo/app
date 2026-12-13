"use client";

import { useEffect, useRef, useState } from "react";
import { KIND_LABEL, type Build } from "@/lib/hackathon/types";
import { useBuilds, type FeedSort } from "@/lib/hackathon/useBuilds";

/** A built page, run safely: scripts work, but it cannot touch BOFFO_ or the visitor's sign-in. */
export function BuildFrame({ html, title, className }: { html: string; title: string; className?: string }) {
  return <iframe className={className ?? "hx-frame"} title={title} sandbox="allow-scripts" srcDoc={html} />;
}

/** A small live preview, drawn at desktop size and scaled down. Only runs while on screen. */
function Thumb({ html, title }: { html: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / 1280));
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    ro.observe(el);
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div ref={box} className="hx-thumb">
      {visible && (
        <iframe
          title={title}
          sandbox="allow-scripts"
          srcDoc={html}
          tabIndex={-1}
          aria-hidden
          scrolling="no"
          style={{ zoom: scale }}
        />
      )}
    </div>
  );
}

function badge(b: Build): string {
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
      title={mine ? "Your build" : signedIn ? (voted ? "Take your vote back" : "Vote for this build") : "Sign in to vote"}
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
  onOpen: () => void;
  onVote: () => void;
}) {
  const { b, voted, meId } = props;
  const tag = badge(b);
  return (
    <article className={`hx-card ${b.hidden ? "is-hidden" : ""}`}>
      <button type="button" className="hx-card-open" onClick={props.onOpen} aria-label={`Open ${b.display_name}'s build`}>
        <span className="hx-card-bar">
          <span className="hx-window-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="hx-card-kind">{KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}</span>
          {tag && <span className="hx-card-tag">{tag}</span>}
        </span>
        <Thumb html={b.html} title={`${b.display_name}'s build`} />
        <span className="hx-card-open-hint" aria-hidden>
          Open ↗
        </span>
      </button>
      <div className="hx-card-body">
        <p className="hx-card-title" title={b.objective ?? ""}>
          {b.objective ?? "Untitled build"}
        </p>
        <div className="hx-card-meta">
          <span className="hx-card-author">
            <span className="hx-avatar">{b.display_name.slice(0, 1).toUpperCase()}</span>
            <span>
              {b.display_name}
              {b.hidden ? " · hidden" : ""}
            </span>
          </span>
          <VoteButton b={b} voted={voted} mine={b.user_id === meId} signedIn={!!meId} onVote={props.onVote} />
        </div>
      </div>
    </article>
  );
}

export function BuildViewer(props: {
  b: Build;
  voted: boolean;
  meId: string | null;
  onVote: () => void;
  onHide?: (hidden: boolean) => void;
  onClose: () => void;
}) {
  const { b, voted, meId, onClose } = props;
  const mine = b.user_id === meId;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="hx-viewer" role="dialog" aria-modal aria-label={`${b.display_name}'s build`}>
      <div className="hx-viewer-bar">
        <div className="grow">
          <strong className="hx-viewer-title">{b.objective ?? "Untitled build"}</strong>
          <span className="muted small">
            by {b.display_name}
            {mine ? " (you)" : ""} · {b.prompts.length === 1 ? "1 prompt" : `${b.prompts.length} prompts`}
            {badge(b) ? ` · ${badge(b)}` : ""}
          </span>
        </div>
        <VoteButton b={b} voted={voted} mine={mine} signedIn={!!meId} onVote={props.onVote} />
        {mine && props.onHide && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => props.onHide!(!b.hidden)}>
            {b.hidden ? "Show in feed" : "Hide from feed"}
          </button>
        )}
        <button type="button" className="btn btn-small" onClick={onClose}>
          Close
        </button>
      </div>
      <BuildFrame html={b.html} title={`${b.display_name}'s build`} className="hx-viewer-frame" />
      {b.prompts.length > 0 && (
        <details className="hx-viewer-prompts">
          <summary>How it was built</summary>
          <ol>
            {b.prompts.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/** A grid of builds from the feed, with the viewer and voting wired up. */
export function BuildGrid(props: {
  sort: FeedSort;
  pageSize: number;
  meId: string | null;
  paged?: boolean;
  empty: React.ReactNode;
}) {
  const { sort, pageSize, meId } = props;
  const feed = useBuilds({ sort, pageSize, meId });
  const [openId, setOpenId] = useState<string | null>(null);
  const open = feed.builds.find((b) => b.id === openId) ?? null;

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
              onOpen={() => setOpenId(b.id)}
              onVote={() => feed.toggleVote(b)}
            />
          ))}
        </div>
      )}
      {props.paged && feed.hasMore && (
        <div className="hx-more">
          <button type="button" className="btn" disabled={feed.loading} onClick={feed.loadMore}>
            {feed.loading ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
      {open && (
        <BuildViewer
          b={open}
          voted={feed.voted.has(open.id)}
          meId={meId}
          onVote={() => feed.toggleVote(open)}
          onHide={(hidden) => feed.setHidden(open, hidden)}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}
