"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildFrame, Thumb, badge } from "@/components/hackathon/Builds";
import Pump from "@/components/hackathon/Pump";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { ago, count, errorText } from "@/lib/hackathon/format";
import { KIND_LABEL, type Build, type Comment } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

type Voter = { user_id: string; display_name: string; created_at: string };

// A build's intro page: a preview and the facts first, the full build one
// click away, then who voted and what people said.
export default function BuildPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [b, setB] = useState<Build | null>(null);
  const [missing, setMissing] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [pop, setPop] = useState(0);
  const [parent, setParent] = useState<Build | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [full, setFull] = useState(false);
  const counted = useRef(false);

  const loadVoters = useCallback(async () => {
    const { data } = await supabase.rpc("hx_build_voters", {
      p_build: id,
      p_limit: 60,
    });
    setVoters((data ?? []) as Voter[]);
  }, [id]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("hx_builds")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!data) {
      setMissing(true);
      return;
    }
    const build = data as Build;
    setB(build);
    const [{ data: cs }, { data: par }] = await Promise.all([
      supabase
        .from("hx_build_comments")
        .select("*")
        .eq("build_id", id)
        .order("created_at", { ascending: false }),
      build.parent_id
        ? supabase
            .from("hx_builds")
            .select("*")
            .eq("id", build.parent_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      loadVoters(),
    ]);
    setComments((cs ?? []) as Comment[]);
    setParent((par as Build | null) ?? null);
  }, [id, loadVoters]);

  useEffect(() => {
    load();
  }, [load]);

  // Count one view per visit to this page in a browser session.
  useEffect(() => {
    if (counted.current || !b) return;
    counted.current = true;
    const key = `hx-viewed-${b.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    supabase.rpc("hx_view_build", { p_build: b.id }).then(({ error: err }) => {
      if (!err) setB((cur) => (cur ? { ...cur, views: cur.views + 1 } : cur));
    });
  }, [b]);

  useEffect(() => {
    if (!me.signedIn) return;
    supabase
      .from("hx_build_interest")
      .select("build_id")
      .eq("build_id", id)
      .maybeSingle()
      .then(({ data }) => setWanted(!!data));
  }, [me.signedIn, id]);

  // The full view: Escape closes it, and the page behind does not scroll.
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full]);

  async function want() {
    if (!b) return;
    setError("");
    if (!me.signedIn) return setError("Sign in to pledge $1 for this build.");
    const { data, error: err } = await supabase.rpc("hx_toggle_interest", {
      p_build: b.id,
    });
    if (err) return setError(errorText(err));
    const row = (Array.isArray(data) ? data[0] : data) as {
      wanted: boolean;
      interest: number;
    };
    setWanted(row.wanted);
    if (row.wanted) setPop((p) => p + 1);
    setB({ ...b, interest: row.interest });
  }

  async function share() {
    if (!b) return;
    const url = `${window.location.origin}${BASE}/b/${b.id}`;
    const title = b.objective ?? "A build from the AI Prompt Hackathon";
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2200);
    } catch {
      /* the visitor closed the share sheet */
    }
  }

  async function takeChallenge() {
    if (!b) return;
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_take_challenge", {
      p_build: b.id,
    });
    if (err) {
      setBusy(false);
      return setError(errorText(err));
    }
    router.push(`${BASE}/h/${data as string}`);
  }

  async function keepBuilding() {
    if (!b) return;
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_continue", {
      p_build: b.id,
    });
    if (err) {
      setBusy(false);
      return setError(errorText(err));
    }
    router.push(`${BASE}/h/${data as string}`);
  }

  async function setHidden(hidden: boolean) {
    if (!b) return;
    const { error: err } = await supabase.rpc("hx_set_build_hidden", {
      p_build: b.id,
      p_hidden: hidden,
    });
    if (err) setError(errorText(err));
    else setB({ ...b, hidden });
  }

  if (missing) {
    return (
      <>
        <Header me={me} />
        <main className="hx-page">
          <div className="hx-empty hx-empty-page">
            <h1>This build is not here</h1>
            <p className="muted">
              It may have been hidden by its builder, or the link is wrong.
            </p>
            <Link
              prefetch={false}
              className="btn btn-primary"
              href={`${BASE}/builds`}
            >
              Browse builds
            </Link>
          </div>
          <Footer />
        </main>
      </>
    );
  }

  const mine = !!b && b.user_id === me.id;
  const tag = b ? badge(b) : "";
  const rate =
    b && b.views > 0
      ? Math.min(100, Math.round((b.interest / b.views) * 100))
      : 0;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-intro-page">
        {!b ? (
          <div className="hx-intro" aria-busy>
            <div className="hx-card-ghost hx-player-ghost" />
          </div>
        ) : (
          <>
            <Link prefetch={false} href={`${BASE}/builds`} className="hx-back">
              ← All builds
            </Link>

            <section className="hx-intro">
              <div className="hx-intro-info">
                <div className="hx-intro-head">
                  <span className="hx-watch-kind">
                    {KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}
                    {tag && <span className="hx-watch-tag">{tag}</span>}
                    {b.hidden && <span className="hx-watch-tag">Hidden</span>}
                    {parent && (
                      <Link
                        prefetch={false}
                        href={`${BASE}/b/${parent.id}`}
                        className="hx-watch-tag"
                      >
                        Remix of earlier ↗
                      </Link>
                    )}
                  </span>
                  <h1
                    className="hx-intro-title"
                    title={b.objective ?? undefined}
                  >
                    {b.objective ?? "Untitled build"}
                  </h1>
                  <Link
                    prefetch={false}
                    href={`${BASE}/u/${b.user_id}`}
                    className="hx-watch-author"
                  >
                    <span className="hx-avatar">
                      {b.display_name.slice(0, 1).toUpperCase()}
                    </span>
                    <span>
                      <strong>{b.display_name}</strong>
                      <span className="muted small">
                        {b.practice
                          ? "Solo practice"
                          : `${b.players}-player game`}{" "}
                        · {ago(b.created_at)}
                      </span>
                    </span>
                  </Link>
                </div>

                <div className="hx-intro-stats">
                  <span>
                    <strong>{count(b.likes)}</strong>
                    {b.likes === 1 ? "vote" : "votes"}
                  </span>
                  <span>
                    <strong>{count(b.views)}</strong>
                    views
                  </span>
                  <span>
                    <strong>{count(b.interest)}</strong>
                    would pay $1
                  </span>
                  <span>
                    <strong>{count(comments.length)}</strong>
                    {comments.length === 1 ? "comment" : "comments"}
                  </span>
                </div>

                <div className="hx-intro-actions">
                  <button
                    type="button"
                    className={`hx-pay ${wanted ? "on" : ""}`}
                    disabled={mine}
                    aria-pressed={wanted}
                    onClick={want}
                    title={
                      mine
                        ? "Your build"
                        : "A pledge, not a payment: it tells the builder you'd pay $1 for this"
                    }
                  >
                    <span className="hx-pay-coin" aria-hidden>
                      $1
                    </span>
                    <span className="hx-pay-text">
                      <strong>
                        {mine
                          ? "People who'd pay $1"
                          : wanted
                            ? "You'd pay $1 for this"
                            : "I'd pay $1 for this"}
                      </strong>
                      <small>
                        {mine
                          ? "Demand for your build"
                          : wanted
                            ? "Pledged · tap to take it back"
                            : "A pledge, not a payment"}
                      </small>
                    </span>
                    <span className="hx-pay-count">{count(b.interest)}</span>
                    {pop > 0 && (
                      <span key={pop} className="hx-pay-pop" aria-hidden>
                        +$1
                      </span>
                    )}
                  </button>
                  <div className="hx-intro-cta">
                    <button
                      type="button"
                      className="btn btn-primary hx-intro-open"
                      onClick={() => setFull(true)}
                    >
                      View full build ⤢
                    </button>
                    {mine ? (
                      <button
                        type="button"
                        className="btn hx-intro-open"
                        disabled={busy}
                        onClick={keepBuilding}
                      >
                        {busy ? "Starting…" : "Keep building →"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn hx-intro-open"
                        disabled={busy}
                        onClick={takeChallenge}
                      >
                        {busy ? "Starting…" : "Take this challenge →"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn hx-intro-open hx-intro-share"
                      onClick={share}
                      title="Copy the link"
                      aria-label="Share"
                    >
                      {shared ? "✓" : "↗"}
                    </button>
                  </div>
                  {error && <p className="hx-err">{error}</p>}
                </div>
              </div>

              <button
                type="button"
                className="hx-intro-preview"
                onClick={() => setFull(true)}
                aria-label="View the full build"
              >
                <span className="hx-intro-bar" aria-hidden>
                  <span className="hx-window-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
                <Thumb html={b.html} title={`${b.display_name}'s build`} />
                <span className="hx-intro-play" aria-hidden>
                  <span>⤢</span> View full build
                </span>
              </button>
            </section>

            <Pump
              buildId={b.id}
              total={b.pumps ?? 0}
              mine={mine}
              signedIn={me.signedIn}
              loading={me.loading}
              onTotal={(n) => setB((cur) => (cur ? { ...cur, pumps: n } : cur))}
            />

            <div className="hx-build-body solo">
              <div className="hx-build-main">
                <div className="hx-detail">
                  <section className="hx-detail-row">
                    <div className="hx-detail-label">
                      <span className="hx-kicker">Votes</span>
                      <strong>{count(b.likes)}</strong>
                    </div>
                    <div className="hx-detail-body">
                      {voters.length === 0 ? (
                        <p className="muted">
                          No votes yet.{" "}
                          {mine
                            ? "Share the link to get some."
                            : "Vote for it from the Builds feed."}
                        </p>
                      ) : (
                        <div className="hx-voter-stack">
                          <span className="hx-stack">
                            {voters.slice(0, 10).map((v) => (
                              <Link
                                prefetch={false}
                                key={v.user_id}
                                href={`${BASE}/u/${v.user_id}`}
                                className="hx-avatar"
                                title={`${v.display_name} · ${ago(v.created_at)}`}
                              >
                                {v.display_name.slice(0, 1).toUpperCase()}
                              </Link>
                            ))}
                          </span>
                          <span className="muted">
                            Voted by{" "}
                            <b>
                              {voters
                                .slice(0, 2)
                                .map((v) =>
                                  v.user_id === me.id ? "you" : v.display_name,
                                )
                                .join(" and ")}
                            </b>
                            {voters.length > 2
                              ? ` and ${voters.length - 2} ${voters.length - 2 === 1 ? "other" : "others"}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </section>

                  {b.prompts.length > 0 && (
                    <section className="hx-detail-row">
                      <div className="hx-detail-label">
                        <span className="hx-kicker">How it was built</span>
                        <strong>{b.prompts.length}</strong>
                      </div>
                      <div className="hx-detail-body">
                        <ol className="hx-desc-prompts">
                          {b.prompts.map((p, i) => (
                            <li key={i}>
                              <b>{i + 1}</b>
                              <span>{p}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </section>
                  )}

                  <section className="hx-detail-row">
                    <div className="hx-detail-label">
                      <span className="hx-kicker">Comments</span>
                      <strong>{count(comments.length)}</strong>
                    </div>
                    <div className="hx-detail-body">
                      <Comments
                        build={b}
                        comments={comments}
                        setComments={setComments}
                        me={me}
                        onCount={(n) => setB({ ...b, comments: n })}
                      />
                    </div>
                  </section>
                </div>
                {mine && (
                  <div className="hx-owner-row">
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => setHidden(!b.hidden)}
                    >
                      {b.hidden ? "Show in the feed" : "Hide from the feed"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {full && (
              <div
                className="hx-full"
                role="dialog"
                aria-modal
                aria-label="Full build"
              >
                <div className="hx-full-bar">
                  <div className="grow">
                    <strong>{b.objective ?? "Untitled build"}</strong>
                    <span className="muted small">by {b.display_name}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => setFull(false)}
                  >
                    Close ✕
                  </button>
                </div>
                <BuildFrame
                  html={b.html}
                  title={`${b.display_name}'s build`}
                  className="hx-full-frame"
                />
              </div>
            )}
          </>
        )}
        <Footer />
      </main>
    </>
  );
}

function Comments(props: {
  build: Build;
  comments: Comment[];
  setComments: (c: Comment[]) => void;
  me: ReturnType<typeof useMe>;
  onCount: (n: number) => void;
}) {
  const { build, comments, me } = props;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function post() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.rpc("hx_add_comment", {
      p_build: build.id,
      p_body: text,
    });
    setBusy(false);
    if (error) return setErr(errorText(error));
    const next = [data as Comment, ...comments];
    props.setComments(next);
    props.onCount(next.length);
    setText("");
  }

  async function remove(c: Comment) {
    const { error } = await supabase.rpc("hx_delete_comment", {
      p_comment: c.id,
    });
    if (error) return setErr(errorText(error));
    const next = comments.filter((x) => x.id !== c.id);
    props.setComments(next);
    props.onCount(next.length);
  }

  return (
    <section className="hx-comments">
      <h2>
        {comments.length} {comments.length === 1 ? "comment" : "comments"}
      </h2>
      {me.signedIn ? (
        <div className="hx-comment-form">
          <span className="hx-avatar">{me.name.slice(0, 1).toUpperCase()}</span>
          <div className="grow">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Add a comment…"
              rows={text ? 3 : 1}
              maxLength={1000}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post();
              }}
            />
            {text && (
              <div className="hx-comment-actions">
                {err && <span className="hx-err">{err}</span>}
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => setText("")}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  disabled={busy || !text.trim()}
                  onClick={post}
                >
                  {busy ? "Posting…" : "Comment"}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="hx-comment-signin">
          <span className="muted small">Sign in to join the conversation.</span>
          <SignIn small label="Sign in" />
        </div>
      )}
      <ul className="hx-comment-list">
        {comments.map((c) => (
          <li key={c.id}>
            <Link
              prefetch={false}
              href={`${BASE}/u/${c.user_id}`}
              className="hx-avatar"
            >
              {c.display_name.slice(0, 1).toUpperCase()}
            </Link>
            <div className="grow">
              <span className="hx-comment-head">
                <Link prefetch={false} href={`${BASE}/u/${c.user_id}`}>
                  {c.display_name}
                </Link>
                {c.user_id === build.user_id && (
                  <span className="hx-comment-badge">Builder</span>
                )}
                <span className="muted">{ago(c.created_at)}</span>
              </span>
              <p>{c.body}</p>
            </div>
            {(c.user_id === me.id || build.user_id === me.id) && (
              <button
                type="button"
                className="hx-comment-del"
                onClick={() => remove(c)}
                aria-label="Remove comment"
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
