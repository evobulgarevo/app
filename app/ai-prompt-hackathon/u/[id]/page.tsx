"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import { BuildGrid, Thumb } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { Cup, Trophy } from "@/components/hackathon/Shapes";
import { HonourRow } from "@/components/hackathon/Honours";
import { DollarFigure } from "@/components/hackathon/PayDollar";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { count, errorText } from "@/lib/hackathon/format";
import { honoursFor, withSamples } from "@/lib/hackathon/honours";
import {
  KIND_LABEL,
  ROLE_OPTIONS,
  type Build,
  type Leader,
  type Profile,
} from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

type Stats = {
  name: string;
  votes: number;
  builds: number;
  wins: number;
  interest: number;
  paid: number;
  views: number;
  pumps: number;
  rank: number | null;
  of: number;
};

const LINKS: { key: keyof Profile["links"]; label: string }[] = [
  { key: "website", label: "Website" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "github", label: "GitHub" },
  { key: "x", label: "X" },
];

// A builder's portfolio: who they are, what they're open to, their best work,
// the proof (votes, $1 backers, trophies), then everything they've built.
export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const mine = me.signedIn && me.id === id;
  const [stats, setStats] = useState<Stats | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [sort, setSort] = useState<"top" | "new">("new");
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const [{ data: board }, { data: rows }, { data: prof }] = await Promise.all(
      [
        supabase.rpc("hx_leaderboard", { p_limit: 200 }),
        supabase
          .from("hx_builds")
          .select("*")
          .eq("user_id", id)
          .order("likes", { ascending: false }),
        supabase
          .from("hx_profiles")
          .select("*")
          .eq("user_id", id)
          .maybeSingle(),
      ],
    );
    const list = ((rows ?? []) as Build[]).filter((b) => !b.hidden);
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
    const paid = list.reduce((s, b) => s + (b.paid ?? 0), 0);
    setBuilds(list);
    setProfile((prof as Profile | null) ?? null);
    setStats({
      name:
        row?.display_name ??
        list[0]?.display_name ??
        (me.id === id ? me.name : "Builder"),
      votes: list.reduce((s, b) => s + b.likes, 0),
      builds: list.length,
      wins: list.filter((b) => b.place === 1 && b.players > 1).length,
      interest: paid,
      paid,
      views: list.reduce((s, b) => s + (b.views ?? 0), 0),
      pumps: list.reduce((s, b) => s + (b.pumps ?? 0), 0),
      rank: row?.rank ?? null,
      of: ranked.length,
    });
  }, [id, me.id, me.name]);

  useEffect(() => {
    if (!me.loading) load();
  }, [me.loading, load]);

  const tier =
    stats?.rank && stats.rank <= 3 ? (stats.rank as 1 | 2 | 3) : null;
  const honours = stats ? honoursFor(stats) : [];
  const pinned = (profile?.pinned ?? [])
    .map((pid) => builds.find((b) => b.id === pid))
    .filter(Boolean) as Build[];
  const featured = (pinned.length ? pinned : builds.slice(0, 3)).slice(0, 3);
  const links = LINKS.filter((l) => profile?.links?.[l.key]);

  async function shareProfile() {
    const url = `${window.location.origin}${BASE}/u/${id}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({
          title: `${stats?.name ?? "A builder"} on BOFFO_`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* closed the share sheet */
    }
  }

  // What's left to make the portfolio great, for the owner.
  const todo = mine
    ? [
        { done: Boolean(profile?.headline), label: "Add a headline" },
        { done: (profile?.roles ?? []).length > 0, label: "Pick your roles" },
        {
          done: (profile?.pinned ?? []).length > 0,
          label: "Pin your best work",
        },
        {
          done: builds.some((b) => b.source === "upload"),
          label: "Upload outside work",
          href: `${BASE}/upload`,
        },
        { done: (stats?.paid ?? 0) > 0, label: "Get your first $1 backer" },
      ]
    : [];
  const progress = todo.length
    ? Math.round((todo.filter((t) => t.done).length / todo.length) * 100)
    : 0;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-profile-page hx-portfolio">
        <section className={`hx-pf-hero ${tier ? `tier-${tier}` : ""}`}>
          <div className="hx-pf-glow" aria-hidden />
          <div className="hx-pf-id">
            <span
              className={`hx-avatar hx-avatar-xl ${tier ? `ring-${tier}` : ""}`}
            >
              {(stats?.name ?? " ").slice(0, 1).toUpperCase()}
            </span>
            <div className="hx-pf-name">
              <div className="hx-pf-badges">
                {profile?.open_to_work && (
                  <span className="hx-open-badge">● Open to work</span>
                )}
                {tier && (
                  <span
                    className={`hx-honour t-${tier === 1 ? "gold" : tier === 2 ? "silver" : "bronze"}`}
                  >
                    #{tier} builder
                  </span>
                )}
              </div>
              <h1>{stats?.name ?? "…"}</h1>
              <p className="hx-pf-headline">
                {profile?.headline ??
                  (mine
                    ? "Add a headline so people know what you do."
                    : "Builder on BOFFO_")}
              </p>
              <div className="hx-pf-meta">
                {profile?.location && <span>📍 {profile.location}</span>}
                {links.map((l) => (
                  <a
                    key={l.key}
                    href={profile!.links[l.key]}
                    target="_blank"
                    rel="noopener noreferrer nofollow ugc"
                  >
                    {l.label} ↗
                  </a>
                ))}
              </div>
              {(profile?.roles ?? []).length > 0 && (
                <div className="hx-pf-roles">
                  {profile!.roles.map((r) => (
                    <span key={r}>{r}</span>
                  ))}
                </div>
              )}
              <HonourRow list={honours} max={5} />
            </div>
          </div>
          <div className="hx-pf-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={shareProfile}
            >
              {copied ? "Link copied ✓" : "Share portfolio ↗"}
            </button>
            {mine && (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setEditing(true)}
                >
                  ✎ Edit profile
                </button>
                <Link prefetch={false} className="btn" href={`${BASE}/upload`}>
                  ⇪ Upload a build
                </Link>
              </>
            )}
          </div>
        </section>

        {profile?.bio && <p className="hx-pf-bio">{profile.bio}</p>}

        {mine && progress < 100 && (
          <section className="hx-pf-todo">
            <div>
              <span className="hx-kicker">
                Portfolio strength · {progress}%
              </span>
              <span className="hx-pf-meter" aria-hidden>
                <i style={{ width: `${progress}%` }} />
              </span>
            </div>
            <ul>
              {todo.map((t) => (
                <li key={t.label} className={t.done ? "done" : ""}>
                  <span aria-hidden>{t.done ? "✓" : "○"}</span>
                  {t.href && !t.done ? (
                    <Link prefetch={false} href={t.href}>
                      {t.label}
                    </Link>
                  ) : !t.done && t.label !== "Get your first $1 backer" ? (
                    <button type="button" onClick={() => setEditing(true)}>
                      {t.label}
                    </button>
                  ) : (
                    t.label
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="hx-pf-proof">
          <div className={`hx-tile ${tier ? `tile-${tier}` : ""}`}>
            <span className="hx-tile-label">Rank</span>
            <strong>{stats?.rank ? `#${stats.rank}` : "–"}</strong>
            <span className="muted small">
              {stats?.rank ? `of ${stats.of} builders` : "Not ranked yet"}
            </span>
          </div>
          <div className="hx-tile hx-tile-paid">
            <span className="hx-tile-label">Backers</span>
            <span className="hx-tile-dollar">
              <DollarFigure />
              <strong>× {count(stats?.paid ?? 0)}</strong>
            </span>
            <span className="muted small">people paid $1 for their work</span>
          </div>
          <div className="hx-tile">
            <span className="hx-tile-label">Votes</span>
            <strong>{count(stats?.votes ?? 0)}</strong>
            <span className="muted small">
              {count(stats?.pumps ?? 0)} pumps · {count(stats?.views ?? 0)}{" "}
              views
            </span>
          </div>
          <div className="hx-tile">
            <span className="hx-tile-label">Builds</span>
            <strong>{stats?.builds ?? 0}</strong>
            <span className="muted small">
              {builds.filter((b) => b.source === "upload").length} uploaded
            </span>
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

        {featured.length > 0 && (
          <section className="hx-pf-featured">
            <div className="hx-story-head">
              <span className="hx-kicker">
                {pinned.length ? "Pinned" : "Top work"}
              </span>
              <h2>Featured work</h2>
            </div>
            <div className={`hx-pf-feature-grid n-${featured.length}`}>
              {featured.map((b, i) => (
                <Link
                  prefetch={false}
                  key={b.id}
                  href={`${BASE}/b/${b.id}`}
                  className={`hx-pf-card ${i === 0 ? "is-lead" : ""}`}
                >
                  <span className="hx-pf-card-thumb">
                    {b.html ? (
                      <Thumb html={b.html} title={b.objective ?? "Build"} />
                    ) : (
                      <span className="hx-pf-card-link">
                        ↗ {(b.external_url ?? "").replace(/^https?:\/\//, "")}
                      </span>
                    )}
                  </span>
                  <span className="hx-pf-card-text">
                    <span className="hx-watch-kind">
                      {KIND_LABEL[b.objective_kind ?? ""] ?? "Build"}
                      {b.source === "upload" && (
                        <span className="hx-watch-tag">Uploaded</span>
                      )}
                    </span>
                    <strong>{b.objective ?? "Untitled build"}</strong>
                    {b.tagline && (
                      <span className="muted small">{b.tagline}</span>
                    )}
                    <span className="hx-pf-card-stats">
                      <span>▲ {count(b.likes)}</span>
                      <span className="hx-green">
                        $1 × {count(b.paid ?? 0)}
                      </span>
                      <span>🔥 {count(b.pumps ?? 0)}</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="hx-chips-bar">
          <span className="hx-section-label">
            {mine ? "All your work" : "All work"}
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
                    No builds yet. Play a game or upload something you&apos;ve
                    made.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      justifyContent: "center",
                    }}
                  >
                    <Link
                      prefetch={false}
                      className="btn btn-primary"
                      href={BASE}
                    >
                      Play now
                    </Link>
                    <Link
                      prefetch={false}
                      className="btn"
                      href={`${BASE}/upload`}
                    >
                      Upload a build
                    </Link>
                  </div>
                </>
              ) : (
                <p className="muted">No public builds yet.</p>
              )
            }
          />
        )}

        {editing && (
          <ProfileEditor
            profile={profile}
            builds={builds}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              load();
            }}
          />
        )}
        <Footer />
      </main>
    </>
  );
}

function ProfileEditor(props: {
  profile: Profile | null;
  builds: Build[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const p = props.profile;
  const [headline, setHeadline] = useState(p?.headline ?? "");
  const [bio, setBio] = useState(p?.bio ?? "");
  const [location, setLocation] = useState(p?.location ?? "");
  const [links, setLinks] = useState<Profile["links"]>(p?.links ?? {});
  const [roles, setRoles] = useState<string[]>(p?.roles ?? []);
  const [open, setOpen] = useState(p?.open_to_work ?? false);
  const [pinned, setPinned] = useState<string[]>(p?.pinned ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [props]);

  function toggle<T>(list: T[], v: T, max: number): T[] {
    return list.includes(v)
      ? list.filter((x) => x !== v)
      : list.length >= max
        ? list
        : [...list, v];
  }

  async function save() {
    setBusy(true);
    setError("");
    const clean = Object.fromEntries(
      Object.entries(links)
        .map(([k, v]) => [k, (v ?? "").trim()])
        .filter(([, v]) => v),
    );
    const { error: err } = await supabase.rpc("hx_save_profile", {
      p_headline: headline,
      p_bio: bio,
      p_location: location,
      p_links: clean,
      p_roles: roles,
      p_open: open,
      p_pinned: pinned,
    });
    setBusy(false);
    if (err) return setError(errorText(err));
    props.onSaved();
  }

  return (
    <div className="hx-sheet-back" onClick={props.onClose}>
      <div
        className="hx-sheet"
        role="dialog"
        aria-modal
        aria-label="Edit profile"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hx-sheet-head">
          <div>
            <span className="hx-kicker">Portfolio</span>
            <h2>Edit your profile</h2>
          </div>
          <button
            type="button"
            className="btn btn-small"
            onClick={props.onClose}
          >
            Close ✕
          </button>
        </div>
        <div className="hx-sheet-body">
          <label className="hx-field">
            <span>Headline</span>
            <input
              value={headline}
              maxLength={120}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Product manager who ships with AI"
            />
          </label>
          <label className="hx-field">
            <span>About you</span>
            <textarea
              rows={3}
              maxLength={800}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What you build, what you're great at"
            />
          </label>
          <div className="hx-field-row">
            <label className="hx-field">
              <span>Location</span>
              <input
                value={location}
                maxLength={80}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Lisbon, remote"
              />
            </label>
            <label className="hx-toggle">
              <input
                type="checkbox"
                checked={open}
                onChange={(e) => setOpen(e.target.checked)}
              />
              <span>
                <b>Open to work</b>
                <small className="muted">
                  Companies hiring on BOFFO_ can see it
                </small>
              </span>
            </label>
          </div>
          <div className="hx-field">
            <span>Roles (up to 6)</span>
            <div className="hx-pick-row">
              {ROLE_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`hx-pick ${roles.includes(r) ? "on" : ""}`}
                  onClick={() => setRoles(toggle(roles, r, 6))}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="hx-field-row">
            {LINKS.map((l) => (
              <label key={l.key} className="hx-field">
                <span>{l.label}</span>
                <input
                  inputMode="url"
                  value={links[l.key] ?? ""}
                  maxLength={300}
                  onChange={(e) =>
                    setLinks({ ...links, [l.key]: e.target.value })
                  }
                  placeholder="https://"
                />
              </label>
            ))}
          </div>
          {props.builds.length > 0 && (
            <div className="hx-field">
              <span>Pin your best work (up to 3)</span>
              <div className="hx-pin-list">
                {props.builds.slice(0, 30).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`hx-pin ${pinned.includes(b.id) ? "on" : ""}`}
                    onClick={() => setPinned(toggle(pinned, b.id, 3))}
                  >
                    <span aria-hidden>{pinned.includes(b.id) ? "★" : "☆"}</span>
                    <span className="grow">
                      {b.objective ?? "Untitled build"}
                    </span>
                    <span className="muted small">▲ {b.likes}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="hx-sheet-foot">
          {error && <p className="hx-err">{error}</p>}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={props.onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={save}
          >
            {busy ? "Saving…" : "Save profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
