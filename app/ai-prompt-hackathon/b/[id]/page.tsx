"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildFrame, Thumb, badge } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import Pump from "@/components/hackathon/Pump";
import PayDollar from "@/components/hackathon/PayDollar";
import { StoryEditor, StorySections } from "@/components/hackathon/Story";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { ago, count, errorText } from "@/lib/hackathon/format";
import { KIND_LABEL, type Build, type Comment } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

type Person = {
  user_id: string | null;
  display_name: string;
  created_at: string;
};
type EventRef = { code: string; title: string; company: string };

export default function BuildPageRoute() {
  return (
    <Suspense>
      <BuildPage />
    </Suspense>
  );
}

// "Create X. Twist: Y" reads as a two-tone headline, like boffo.ai's hero.
function splitTitle(s: string): [string, string] {
  const m = s.match(/^(.*?)(\s*Twist:\s*.*)$/i);
  return m ? [m[1].trim(), m[2].trim()] : [s, ""];
}

// A build's landing page, in the boffo.ai design language.
function BuildPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const search = useSearchParams();
  const [b, setB] = useState<Build | null>(null);
  const [missing, setMissing] = useState(false);
  const [voters, setVoters] = useState<Person[]>([]);
  const [payers, setPayers] = useState<Person[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [parent, setParent] = useState<Build | null>(null);
  const [event, setEvent] = useState<EventRef | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [full, setFull] = useState(false);
  const [editing, setEditing] = useState(false);
  const counted = useRef(false);

  const loadPeople = useCallback(async () => {
    const [{ data: v }, { data: p }] = await Promise.all([
      supabase.rpc("hx_build_voters", { p_build: id, p_limit: 40 }),
      supabase.rpc("hx_build_payers", { p_build: id, p_limit: 40 }),
    ]);
    setVoters((v ?? []) as Person[]);
    setPayers((p ?? []) as Person[]);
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
    const [{ data: cs }, { data: par }, { data: ev }] = await Promise.all([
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
      build.hiring_id && !build.hidden
        ? supabase.rpc("hx_event_of", { p_hiring: build.hiring_id })
        : Promise.resolve({ data: null }),
      loadPeople(),
    ]);
    setComments((cs ?? []) as Comment[]);
    setParent((par as Build | null) ?? null);
    setEvent(((ev as EventRef[] | null) ?? [])[0] ?? null);
  }, [id, loadPeople]);

  useEffect(() => {
    load();
  }, [load]);

  // Back from Stripe: check the payment with Stripe, then show the new count.
  useEffect(() => {
    const session = search.get("paid");
    if (!session) return;
    router.replace(`${BASE}/b/${id}`, { scroll: false });
    fetch(`${BASE}/api/stripe/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: session }),
    })
      .then((r) => r.json())
      .then((out: { paid?: boolean; error?: string }) => {
        if (out.paid) {
          setNotice(
            "Thank you! Your $1 is in, and the builder can see there's demand.",
          );
          load();
        } else if (out.error) setError(out.error);
      })
      .catch(() =>
        setError(
          "We couldn't check that payment. It may take a minute to show.",
        ),
      );
  }, [search, router, id, load]);

  // Straight from an upload: open the story editor.
  useEffect(() => {
    if (!search.get("story") || !b || !me.id || b.user_id !== me.id) return;
    setEditing(true);
    router.replace(`${BASE}/b/${id}`, { scroll: false });
  }, [search, b, me.id, router, id]);

  // Count one view per visit in a browser session.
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
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full]);

  async function share() {
    if (!b) return;
    const url = `${window.location.origin}${BASE}/b/${b.id}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({
          title: b.objective ?? "A build on BOFFO_",
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2200);
    } catch {
      /* closed the share sheet */
    }
  }

  async function startFrom(rpc: "hx_take_challenge" | "hx_continue") {
    if (!b) return;
    if (!me.signedIn) return setError("Sign in to play.");
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc(rpc, { p_build: b.id });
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

  if (!b) {
    return (
      <>
        <Header me={me} />
        <main className="hx-page hx-lp" aria-busy>
          <div className="hx-lp-hero">
            <div
              className="hx-card-ghost"
              style={{ height: 180, width: "70%", margin: "0 auto" }}
            />
          </div>
          <div className="hx-card-ghost" style={{ height: 420 }} />
        </main>
      </>
    );
  }

  const mine = b.user_id === me.id;
  const tag = badge(b);
  const upload = b.source === "upload";
  const hasHtml = b.html.trim().length > 0;
  const live = b.external_url ?? null;
  const host = live
    ? live.replace(/^https?:\/\//, "").replace(/\/.*$/, "")
    : "";
  const [lead, twist] = splitTitle(b.objective ?? "Untitled build");
  const canPlay = !upload && !(b.hiring_id && !event);
  const stats: [string, string][] = [
    [count(b.likes), b.likes === 1 ? "Vote" : "Votes"],
    [count(b.views), "Views"],
    [count(b.paid ?? 0), "Paid $1"],
    [count(b.pumps ?? 0), "Pumps"],
    [String(b.prompts.length), b.prompts.length === 1 ? "Prompt" : "Prompts"],
    [count(comments.length), comments.length === 1 ? "Comment" : "Comments"],
  ];

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-lp">
        <Link prefetch={false} href={`${BASE}/builds`} className="hx-back">
          ← All builds
        </Link>

        {notice && (
          <div className="hx-notice" role="status">
            <span aria-hidden>💚</span> {notice}
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        )}

        <section className="hx-lp-hero">
          <span className="hx-lp-kicker">
            {KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}
            {upload && <i>Uploaded</i>}
            {tag && <i>{tag}</i>}
            {event && (
              <Link prefetch={false} href={`${BASE}/e/${event.code}`}>
                {event.title} · {event.company} ↗
              </Link>
            )}
            {b.hiring_id && !event && <i>Hiring challenge · private</i>}
            {b.hidden && !b.hiring_id && <i>Hidden</i>}
            {parent && (
              <Link prefetch={false} href={`${BASE}/b/${parent.id}`}>
                Remix of earlier ↗
              </Link>
            )}
          </span>
          <h1>
            <span>{lead}</span>
            {twist && <span className="dim">{twist}</span>}
          </h1>
          <p className="hx-lp-sub">
            {b.tagline ??
              (upload
                ? `Made by ${b.display_name}.`
                : `Built with AI in ${b.prompts.length} ${b.prompts.length === 1 ? "prompt" : "prompts"} by ${b.display_name}.`)}
          </p>
          <div className="hx-lp-actions">
            {hasHtml ? (
              <button
                type="button"
                className="hx-lp-btn"
                onClick={() => setFull(true)}
              >
                View full build <small>⤢</small>
              </button>
            ) : (
              live && (
                <a
                  className="hx-lp-btn"
                  href={live}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                >
                  Visit {host} <small>↗</small>
                </a>
              )
            )}
            {hasHtml && live && (
              <a
                className="hx-lp-btn ghost"
                href={live}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
              >
                Live site ↗
              </a>
            )}
            {canPlay && (
              <button
                type="button"
                className="hx-lp-btn ghost"
                disabled={busy}
                onClick={() =>
                  startFrom(mine ? "hx_continue" : "hx_take_challenge")
                }
              >
                {busy
                  ? "Starting…"
                  : mine
                    ? "Keep building"
                    : "Take this challenge"}
              </button>
            )}
            <button
              type="button"
              className="hx-lp-btn ghost icon"
              onClick={share}
              title="Copy the link"
              aria-label="Share"
            >
              {shared ? "✓" : "↗"}
            </button>
          </div>
          {error && <p className="hx-err">{error}</p>}
          <Link
            prefetch={false}
            href={`${BASE}/u/${b.user_id}`}
            className="hx-lp-author"
          >
            <span className="hx-avatar">
              {b.display_name.slice(0, 1).toUpperCase()}
            </span>
            <strong>{b.display_name}</strong>
            <span className="muted">
              {upload
                ? "Uploaded"
                : b.practice
                  ? "Solo"
                  : `${b.players}-player game`}{" "}
              · {ago(b.created_at)}
            </span>
          </Link>
        </section>

        {hasHtml ? (
          <button
            type="button"
            className="hx-lp-window"
            onClick={() => setFull(true)}
            aria-label="View the full build"
          >
            <span className="hx-lp-bar" aria-hidden>
              <span className="hx-window-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="hx-lp-url">boffo.ai/b/{b.id.slice(0, 8)}</span>
              <span className="hx-lp-open">⤢ Open</span>
            </span>
            <Thumb html={b.html} title={`${b.display_name}'s build`} />
          </button>
        ) : (
          <a
            className="hx-lp-window"
            href={live ?? "#"}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
          >
            <span className="hx-lp-bar" aria-hidden>
              <span className="hx-window-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="hx-lp-url">{host}</span>
            </span>
            <span className="hx-intro-linkbody">
              <span className="hx-intro-linkicon" aria-hidden>
                ↗
              </span>
              <strong>{host}</strong>
              <span className="muted small">
                Opens the live site in a new tab
              </span>
            </span>
          </a>
        )}

        {!b.hidden && (
          <div className="hx-lp-paystrip">
            <PayDollar
              buildId={b.id}
              builder={b.display_name}
              paid={b.paid ?? 0}
              mine={mine}
            />
          </div>
        )}

        {!(b.hiring_id && !event) && (
          <Pump
            buildId={b.id}
            total={b.pumps ?? 0}
            mine={mine}
            signedIn={me.signedIn}
            loading={me.loading}
            onTotal={(n) => setB((cur) => (cur ? { ...cur, pumps: n } : cur))}
          />
        )}

        <section className="hx-lp-stats" aria-label="Numbers">
          {stats.map(([n, label]) => (
            <div key={label}>
              <strong className={label === "Paid $1" ? "hx-green" : ""}>
                {n}
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </section>

        <StorySections build={b} mine={mine} onEdit={() => setEditing(true)} />

        {b.prompts.length > 0 && (
          <section className="hx-lp-row">
            <div className="hx-lp-row-text">
              <span className="hx-lp-kicker">How it was built</span>
              <h2>
                {b.prompts.length}{" "}
                {b.prompts.length === 1 ? "prompt" : "prompts"} to AI.
                <span className="dim"> That&apos;s all it took.</span>
              </h2>
              <p className="muted">
                Every prompt {mine ? "you" : b.display_name} wrote, in order.
                Take the same challenge and see if you can beat it in fewer.
              </p>
              {canPlay && !mine && (
                <button
                  type="button"
                  className="hx-lp-btn ghost"
                  disabled={busy}
                  onClick={() => startFrom("hx_take_challenge")}
                >
                  Take this challenge
                </button>
              )}
            </div>
            <div className="hx-lp-panel">
              <div className="hx-lp-bar">
                <span className="hx-window-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span className="hx-lp-url">prompts.log</span>
              </div>
              <ol className="hx-lp-prompts">
                {b.prompts.map((p, i) => (
                  <li key={i}>
                    <b>{String(i + 1).padStart(2, "0")}</b>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {!b.hidden && (
          <section className="hx-lp-payband">
            <span className="hx-lp-kicker">Back it</span>
            <PayDollar
              buildId={b.id}
              builder={b.display_name}
              paid={b.paid ?? 0}
              mine={mine}
              variant="band"
            />
          </section>
        )}

        <section className="hx-lp-section">
          <div className="hx-lp-head">
            <span className="hx-lp-kicker">The crowd</span>
            <h2>Backers and voters</h2>
          </div>
          <div className="hx-crowd">
            <PeopleCard
              title="Paid $1"
              green
              total={b.paid ?? 0}
              people={payers}
              me={me.id}
              empty={
                mine
                  ? "No backers yet. Share the link."
                  : "Nobody has paid yet. Be the first."
              }
            />
            <PeopleCard
              title="Voted"
              total={b.likes}
              people={voters}
              me={me.id}
              empty="No votes yet. Vote from the Builds feed."
            />
          </div>
        </section>

        <section className="hx-lp-section hx-comments-block">
          <div className="hx-lp-head">
            <span className="hx-lp-kicker">Comments</span>
            <h2>
              {comments.length
                ? `${count(comments.length)} ${comments.length === 1 ? "comment" : "comments"}`
                : "Say something"}
            </h2>
          </div>
          <Comments
            build={b}
            comments={comments}
            setComments={setComments}
            me={me}
            onCount={(n) => setB({ ...b, comments: n })}
          />
        </section>

        {mine && !(b.hiring_id && !event) && (
          <div className="hx-owner-row">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setEditing(true)}
            >
              ✎ Edit the story
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setHidden(!b.hidden)}
            >
              {b.hidden ? "Show in the feed" : "Hide from the feed"}
            </button>
          </div>
        )}

        {editing && (
          <StoryEditor
            build={b}
            onClose={() => setEditing(false)}
            onSaved={(nb) => {
              setB(nb);
              setEditing(false);
            }}
          />
        )}

        {full && hasHtml && (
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
        <Footer />
      </main>
    </>
  );
}

function PeopleCard(props: {
  title: string;
  total: number;
  people: Person[];
  me: string;
  empty: string;
  green?: boolean;
}) {
  const { title, total, people, me, empty, green } = props;
  return (
    <div className={`hx-people ${green ? "is-green" : ""}`}>
      <div className="hx-people-head">
        <span className="hx-kicker">{title}</span>
        <strong>{count(total)}</strong>
      </div>
      {people.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <ul>
          {people.slice(0, 8).map((p, i) => (
            <li key={`${p.user_id ?? "anon"}-${i}`}>
              <span className="hx-avatar">
                {p.display_name.slice(0, 1).toUpperCase()}
              </span>
              {p.user_id ? (
                <Link prefetch={false} href={`${BASE}/u/${p.user_id}`}>
                  {p.user_id === me ? "You" : p.display_name}
                </Link>
              ) : (
                <span>{p.display_name}</span>
              )}
              <span className="muted small">{ago(p.created_at)}</span>
            </li>
          ))}
          {people.length > 8 && (
            <li className="muted small">and {people.length - 8} more</li>
          )}
        </ul>
      )}
    </div>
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
