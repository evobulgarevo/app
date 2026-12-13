"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildFrame, Thumb, badge } from "@/components/hackathon/Builds";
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
  const [voted, setVoted] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [more, setMore] = useState<Build[]>([]);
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
    const [{ data: cs }, { data: others }, { data: par }] = await Promise.all([
      supabase
        .from("hx_build_comments")
        .select("*")
        .eq("build_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("hx_builds")
        .select("*")
        .eq("user_id", build.user_id)
        .eq("hidden", false)
        .neq("id", id)
        .order("likes", { ascending: false })
        .limit(4),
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
    setMore((others ?? []) as Build[]);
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
    Promise.all([
      supabase
        .from("hx_build_votes")
        .select("build_id")
        .eq("build_id", id)
        .maybeSingle(),
      supabase
        .from("hx_build_interest")
        .select("build_id")
        .eq("build_id", id)
        .maybeSingle(),
    ]).then(([v, w]) => {
      setVoted(!!v.data);
      setWanted(!!w.data);
    });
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

  async function vote() {
    if (!b) return;
    setError("");
    const { data, error: err } = await supabase.rpc("hx_toggle_build_vote", {
      p_build: b.id,
    });
    if (err) return setError(errorText(err));
    const row = (Array.isArray(data) ? data[0] : data) as {
      voted: boolean;
      likes: number;
    };
    setVoted(row.voted);
    setB({ ...b, likes: row.likes });
    loadVoters();
  }

  async function want() {
    if (!b) return;
    setError("");
    const { data, error: err } = await supabase.rpc("hx_toggle_interest", {
      p_build: b.id,
    });
    if (err) return setError(errorText(err));
    const row = (Array.isArray(data) ? data[0] : data) as {
      wanted: boolean;
      interest: number;
    };
    setWanted(row.wanted);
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
            <Link className="btn btn-primary" href={`${BASE}/builds`}>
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
            <Link href={`${BASE}/builds`} className="hx-back">
              ← All builds
            </Link>

            <section className="hx-intro">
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

              <div className="hx-intro-info">
                <span className="hx-watch-kind">
                  {KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}
                  {tag && <span className="hx-watch-tag">{tag}</span>}
                  {b.hidden && <span className="hx-watch-tag">Hidden</span>}
                </span>
                <h1 className="hx-intro-title">
                  {b.objective ?? "Untitled build"}
                </h1>

                <Link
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
                    would use
                  </span>
                  <span>
                    <strong>{count(comments.length)}</strong>
                    {comments.length === 1 ? "comment" : "comments"}
                  </span>
                </div>

                <div className="hx-intro-cta">
                  <button
                    type="button"
                    className="btn btn-primary hx-intro-open"
                    onClick={() => setFull(true)}
                  >
                    View full build ⤢
                  </button>
                  {mine && (
                    <button
                      type="button"
                      className="btn hx-intro-open"
                      disabled={busy}
                      onClick={keepBuilding}
                    >
                      {busy ? "Starting…" : "Keep building →"}
                    </button>
                  )}
                  {!mine && me.signedIn && (
                    <button
                      type="button"
                      className="btn hx-intro-open"
                      disabled={busy}
                      onClick={takeChallenge}
                    >
                      {busy ? "Starting…" : "Take this challenge →"}
                    </button>
                  )}
                </div>

                <div className="hx-watch-actions">
                  <button
                    type="button"
                    className={`hx-pill-btn ${voted ? "on" : ""}`}
                    disabled={mine || !me.signedIn}
                    title={
                      mine
                        ? "Your build"
                        : me.signedIn
                          ? "Vote for this build"
                          : "Sign in to vote"
                    }
                    aria-pressed={voted}
                    onClick={vote}
                  >
                    <span aria-hidden>▲</span> {voted ? "Voted" : "Vote"}
                  </button>
                  <button
                    type="button"
                    className={`hx-pill-btn ${wanted ? "on" : ""}`}
                    disabled={mine || !me.signedIn}
                    title={
                      mine
                        ? "Your build"
                        : me.signedIn
                          ? "Tell the builder you would use this"
                          : "Sign in first"
                    }
                    aria-pressed={wanted}
                    onClick={want}
                  >
                    <span aria-hidden>{wanted ? "✓" : "+"}</span> I&apos;d use
                    this
                  </button>
                  <button type="button" className="hx-pill-btn" onClick={share}>
                    <span aria-hidden>↗</span>{" "}
                    {shared ? "Link copied" : "Share"}
                  </button>
                </div>
                {!me.loading && !me.signedIn && (
                  <span className="muted small">
                    Sign in to vote, comment or say you&apos;d use it.
                  </span>
                )}
                {error && <p className="hx-err">{error}</p>}
                {parent && (
                  <span className="small muted">
                    Built on top of{" "}
                    <Link href={`${BASE}/b/${parent.id}`}>
                      an earlier version
                    </Link>
                    .
                  </span>
                )}
              </div>
            </section>

            <div className="hx-intro-grid">
              <div className="hx-intro-main">
                <Comments
                  build={b}
                  comments={comments}
                  setComments={setComments}
                  me={me}
                  onCount={(n) => setB({ ...b, comments: n })}
                />
              </div>

              <aside className="hx-intro-side">
                <section className="hx-side-card">
                  <div className="hx-side-head">
                    <span className="hx-kicker">Votes</span>
                    <strong>{count(b.likes)}</strong>
                  </div>
                  {voters.length === 0 ? (
                    <p className="small muted">
                      No votes yet.{" "}
                      {mine ? "Share the link to get some." : "Be the first."}
                    </p>
                  ) : (
                    <ul className="hx-voters">
                      {voters.map((v) => (
                        <li key={v.user_id}>
                          <Link
                            href={`${BASE}/u/${v.user_id}`}
                            className="hx-voter"
                          >
                            <span className="hx-avatar">
                              {v.display_name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="grow">{v.display_name}</span>
                            {v.user_id === me.id && (
                              <span className="hx-you">You</span>
                            )}
                            <span className="muted small">
                              {ago(v.created_at)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {!mine && (
                  <section className="hx-side-card hx-challenge-card">
                    <span className="hx-kicker">Your turn</span>
                    <strong>Think you can beat it?</strong>
                    <span className="small muted">
                      Same challenge, a blank page, 3 prompts and 3 minutes.
                      Your build lands next to this one.
                    </span>
                    {me.signedIn ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        disabled={busy}
                        onClick={takeChallenge}
                      >
                        {busy ? "Starting…" : "Take this challenge →"}
                      </button>
                    ) : (
                      <SignIn small label="Sign in to play" />
                    )}
                  </section>
                )}

                <section className="hx-demand">
                  <span className="hx-kicker">Demand check</span>
                  <div className="hx-demand-big">
                    <strong>{count(b.interest)}</strong>
                    <span>
                      {b.interest === 1
                        ? "person would use this"
                        : "people would use this"}
                    </span>
                  </div>
                  <div className="hx-demand-bar" aria-hidden>
                    <i
                      style={{
                        width: `${Math.max(rate, b.interest ? 4 : 0)}%`,
                      }}
                    />
                  </div>
                  <p className="small muted">
                    {b.views > 0
                      ? `${rate}% of ${count(b.views)} visitors said yes.`
                      : "No visitors yet."}{" "}
                    {mine
                      ? "Share the link: every “I'd use this” is a signal that people want it."
                      : "Would you use this if it were real?"}
                  </p>
                  {mine ? (
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={share}
                    >
                      {shared ? "Link copied ✓" : "Copy share link"}
                    </button>
                  ) : me.signedIn ? (
                    <button
                      type="button"
                      className={`btn btn-small ${wanted ? "" : "btn-primary"}`}
                      onClick={want}
                    >
                      {wanted ? "✓ You'd use this" : "I'd use this"}
                    </button>
                  ) : (
                    <SignIn small label="Sign in to say yes" />
                  )}
                </section>

                {b.prompts.length > 0 && (
                  <section className="hx-side-card">
                    <span className="hx-kicker">
                      How it was built ·{" "}
                      {b.prompts.length === 1
                        ? "1 prompt"
                        : `${b.prompts.length} prompts`}
                    </span>
                    <ol className="hx-desc-prompts">
                      {b.prompts.map((p, i) => (
                        <li key={i}>
                          <b>{i + 1}</b>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {more.length > 0 && (
                  <section className="hx-more-from">
                    <span className="hx-kicker">
                      More from {b.display_name}
                    </span>
                    {more.map((m) => (
                      <Link
                        key={m.id}
                        href={`${BASE}/b/${m.id}`}
                        className="hx-mini-card"
                      >
                        <Thumb html={m.html} title={m.objective ?? "Build"} />
                        <span className="hx-mini-text">
                          <span className="hx-mini-title">
                            {m.objective ?? "Untitled build"}
                          </span>
                          <span className="muted small">
                            ▲ {m.likes} · {count(m.views)} views
                          </span>
                        </span>
                      </Link>
                    ))}
                  </section>
                )}

                {mine && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small hx-hide-btn"
                    onClick={() => setHidden(!b.hidden)}
                  >
                    {b.hidden ? "Show in the feed" : "Hide from the feed"}
                  </button>
                )}
              </aside>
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
                    className={`hx-pill-btn ${voted ? "on" : ""}`}
                    disabled={mine || !me.signedIn}
                    onClick={vote}
                    aria-pressed={voted}
                  >
                    <span aria-hidden>▲</span> {count(b.likes)}
                  </button>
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
            <Link href={`${BASE}/u/${c.user_id}`} className="hx-avatar">
              {c.display_name.slice(0, 1).toUpperCase()}
            </Link>
            <div className="grow">
              <span className="hx-comment-head">
                <Link href={`${BASE}/u/${c.user_id}`}>{c.display_name}</Link>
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
