"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildFrame } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { ago, errorText } from "@/lib/hackathon/format";
import { KIND_LABEL } from "@/lib/hackathon/types";
import { accessToken, useMe } from "@/lib/hackathon/useMe";
import {
  ROLE_KINDS,
  ROLE_LABEL,
  TEAM_PRICE,
  TRIAL,
  mins,
  type Candidate,
  type Company,
  type Hiring,
  type RoleKind,
} from "@/lib/hackathon/hiring";

export default function CompanyRoute() {
  return (
    <Suspense>
      <CompanyPage />
    </Suspense>
  );
}

// For companies: run hiring hackathons. Each candidate gets the same challenge,
// the same prompts and the same clock, and the team reviews what they built and
// how they prompted.
function CompanyPage() {
  const me = useMe();
  const router = useRouter();
  const search = useSearchParams();
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const companyId = search.get("c");
  const hiringId = search.get("h");

  const loadCompanies = useCallback(async () => {
    const { data } = await supabase
      .from("hx_companies")
      .select("*")
      .order("created_at");
    setCompanies((data ?? []) as Company[]);
  }, []);

  useEffect(() => {
    if (me.signedIn) loadCompanies();
    else if (!me.loading) setCompanies([]);
  }, [me.signedIn, me.loading, loadCompanies]);

  // Back from Stripe after upgrading.
  useEffect(() => {
    const session = search.get("upgraded");
    if (!session) return;
    fetch(`${BASE}/api/stripe/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: session }),
    })
      .then((r) => r.json())
      .then((out: { paid?: boolean; error?: string }) => {
        if (out.paid)
          setNotice("You're on Team. Unlimited challenges and candidates.");
        else if (out.error) setError(out.error);
        loadCompanies();
      });
    router.replace(`${BASE}/company${companyId ? `?c=${companyId}` : ""}`, {
      scroll: false,
    });
  }, [search, router, companyId, loadCompanies]);

  const current =
    companies?.find((c) => c.id === companyId) ?? companies?.[0] ?? null;

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-company-page">
        {notice && (
          <div className="hx-notice" role="status">
            <span aria-hidden>🎉</span> {notice}
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        )}
        {error && <p className="hx-err">{error}</p>}

        {me.loading || (me.signedIn && companies === null) ? (
          <div className="hx-card-ghost" style={{ height: 320 }} />
        ) : !current ? (
          <Pitch
            signedIn={me.signedIn}
            onCreated={(id) => router.push(`${BASE}/company?c=${id}`)}
          />
        ) : hiringId ? (
          <Review hiringId={hiringId} company={current} />
        ) : (
          <Dashboard
            company={current}
            companies={companies ?? []}
            onChanged={loadCompanies}
          />
        )}
        <Footer />
      </main>
    </>
  );
}

function Pitch({
  signedIn,
  onCreated,
}: {
  signedIn: boolean;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_create_company", {
      p_name: name,
    });
    setBusy(false);
    if (err) return setError(errorText(err));
    onCreated(data as string);
  }

  return (
    <>
      <section className="hx-co-hero">
        <span className="hx-kicker">BOFFO_ for companies</span>
        <h1>
          Hire by watching people build.
          <span>Not by reading CVs.</span>
        </h1>
        <p className="muted">
          Send candidates a timed prompt hackathon for the role. Everyone gets
          the same challenge, the same prompts and the same clock. You see what
          they built, every prompt they wrote, and how long it took.
        </p>
        {signedIn ? (
          <form className="hx-co-create" onSubmit={create}>
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your company's name"
              aria-label="Company name"
            />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Creating…" : "Start free →"}
            </button>
          </form>
        ) : (
          <SignIn label="Sign in to start free" />
        )}
        {error && <p className="hx-err">{error}</p>}
      </section>

      <section className="hx-co-steps">
        {[
          [
            "1.0",
            "Pick the role",
            "Product manager, developer, designer or AI builder. Start from a ready-made challenge or write your own.",
          ],
          [
            "2.0",
            "Send one link",
            "Candidates sign in and get the same brief, prompts and timer. No setup, nothing to install.",
          ],
          [
            "3.0",
            "Compare the work",
            "See each build live, every prompt, time used, then score and note them as a team.",
          ],
        ].map(([n, t, d]) => (
          <article key={n} className="hx-feature">
            <span className="hx-feature-n">{n}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </article>
        ))}
      </section>

      <section className="hx-co-plans">
        <div className="hx-plan">
          <span className="hx-kicker">Trial</span>
          <strong>Free</strong>
          <ul>
            <li>{TRIAL.challenges} open hiring challenge</li>
            <li>Up to {TRIAL.candidates} candidates per challenge</li>
            <li>Builds, prompts and timings</li>
            <li>Scores and notes</li>
          </ul>
        </div>
        <div className="hx-plan is-team">
          <span className="hx-kicker">Team</span>
          <strong>
            ${TEAM_PRICE}
            <small>/month</small>
          </strong>
          <ul>
            <li>Unlimited open challenges</li>
            <li>Unlimited candidates</li>
            <li>Everything in Trial</li>
            <li>Cancel any time</li>
          </ul>
        </div>
      </section>
    </>
  );
}

function Dashboard({
  company,
  companies,
  onChanged,
}: {
  company: Company;
  companies: Company[];
  onChanged: () => void;
}) {
  const [list, setList] = useState<Hiring[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("hx_hiring")
      .select("*")
      .eq("company_id", company.id)
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as Hiring[];
    setList(rows);
    const entries = await Promise.all(
      rows.map(async (h) => {
        const { data: cs } = await supabase.rpc("hx_hiring_candidates", {
          p_hiring: h.id,
        });
        return [h.id, (cs ?? []).length] as const;
      }),
    );
    setCounts(Object.fromEntries(entries));
  }, [company.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function upgrade() {
    setUpgrading(true);
    setError("");
    const token = await accessToken();
    const res = await fetch(`${BASE}/api/company/checkout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ company_id: company.id }),
    });
    const out = (await res.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
    };
    if (out.url) window.location.href = out.url;
    else {
      setUpgrading(false);
      setError(out.error ?? "Could not start the upgrade.");
    }
  }

  async function toggle(h: Hiring) {
    setError("");
    const { error: err } = await supabase.rpc("hx_set_hiring_open", {
      p_hiring: h.id,
      p_open: !h.open,
    });
    if (err) setError(errorText(err));
    else load();
  }

  async function copy(h: Hiring) {
    await navigator.clipboard.writeText(
      `${window.location.origin}${BASE}/hire/${h.code}`,
    );
    setCopied(h.id);
    window.setTimeout(() => setCopied(""), 2000);
  }

  return (
    <>
      <header className="hx-co-head">
        <div>
          <span className="hx-kicker">Hiring hackathons</span>
          <h1>
            {company.name}
            <span className={`hx-plan-badge ${company.plan}`}>
              {company.plan === "team" ? "Team" : "Trial"}
            </span>
          </h1>
          {companies.length > 1 && (
            <div className="hx-pick-row">
              {companies.map((c) => (
                <Link
                  prefetch={false}
                  key={c.id}
                  href={`${BASE}/company?c=${c.id}`}
                  className={`hx-pick ${c.id === company.id ? "on" : ""}`}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="hx-co-head-actions">
          {company.plan === "trial" && (
            <button
              type="button"
              className="btn"
              onClick={upgrade}
              disabled={upgrading}
            >
              {upgrading
                ? "Opening Stripe…"
                : `Upgrade to Team · $${TEAM_PRICE}/mo`}
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreating(true)}
          >
            + New challenge
          </button>
        </div>
      </header>
      {company.plan === "trial" && (
        <p className="muted small hx-co-limit">
          Trial: {TRIAL.challenges} open challenge, up to {TRIAL.candidates}{" "}
          candidates each.
        </p>
      )}
      {error && <p className="hx-err">{error}</p>}

      {creating && (
        <NewChallenge
          company={company}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            load();
            onChanged();
          }}
        />
      )}

      {list.length === 0 && !creating ? (
        <div className="hx-empty">
          <h2>Create your first hiring challenge</h2>
          <p className="muted">
            Pick a role, set the challenge and the clock, then send candidates
            one link.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreating(true)}
          >
            + New challenge
          </button>
        </div>
      ) : (
        <div className="hx-co-list">
          {list.map((h) => (
            <article
              key={h.id}
              className={`hx-co-card ${h.open ? "" : "is-closed"}`}
            >
              <div className="hx-co-card-top">
                <span className="hx-watch-kind">
                  {ROLE_LABEL[h.role_kind] ?? "Role"}
                  <span className="hx-watch-tag">
                    {h.open ? "Open" : "Closed"}
                  </span>
                </span>
                <span className="muted small">{ago(h.created_at)}</span>
              </div>
              <h3>{h.role_title}</h3>
              <p className="muted">{h.objective}</p>
              <div className="hx-co-meta">
                <span>
                  <b>{counts[h.id] ?? 0}</b> candidates
                </span>
                <span>
                  <b>{h.prompt_limit}</b> prompts
                </span>
                <span>
                  <b>{mins(h.time_limit_seconds)}</b>
                </span>
                <span>{KIND_LABEL[h.build_kind] ?? "Build"}</span>
              </div>
              <div className="hx-co-link">
                <code>
                  {BASE}/hire/{h.code}
                </code>
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => copy(h)}
                >
                  {copied === h.id ? "Copied ✓" : "Copy link"}
                </button>
              </div>
              <div className="hx-co-card-actions">
                <Link
                  prefetch={false}
                  className="btn btn-primary btn-small"
                  href={`${BASE}/company?c=${company.id}&h=${h.id}`}
                >
                  Review candidates →
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => toggle(h)}
                >
                  {h.open ? "Close" : "Reopen"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function NewChallenge({
  company,
  onClose,
  onCreated,
}: {
  company: Company;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [role, setRole] = useState<RoleKind>("product");
  const preset = ROLE_KINDS.find((r) => r.id === role)!;
  const [title, setTitle] = useState(preset.title);
  const [build, setBuild] = useState(preset.build);
  const [objective, setObjective] = useState(preset.objective);
  const [brief, setBrief] = useState("");
  const [prompts, setPrompts] = useState(5);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function pick(r: RoleKind) {
    const p = ROLE_KINDS.find((x) => x.id === r)!;
    setRole(r);
    setTitle(p.title);
    setBuild(p.build);
    setObjective(p.objective);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("hx_create_hiring", {
      p_company: company.id,
      p_role_title: title,
      p_role_kind: role,
      p_build_kind: build,
      p_objective: objective,
      p_brief: brief,
      p_prompt_limit: prompts,
      p_time_limit_seconds: minutes * 60,
    });
    setBusy(false);
    if (err) return setError(errorText(err));
    onCreated();
  }

  return (
    <form className="hx-co-new" onSubmit={submit}>
      <div className="hx-sheet-head">
        <div>
          <span className="hx-kicker">New hiring challenge</span>
          <h2>What are you hiring for?</h2>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          Cancel
        </button>
      </div>
      <div className="hx-pick-row">
        {ROLE_KINDS.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`hx-pick ${role === r.id ? "on" : ""}`}
            onClick={() => pick(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="hx-field-row">
        <label className="hx-field">
          <span>Role title</span>
          <input
            required
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Senior Product Manager"
          />
        </label>
        <label className="hx-field">
          <span>They build a</span>
          <select value={build} onChange={(e) => setBuild(e.target.value)}>
            {Object.entries(KIND_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="hx-field">
        <span>The challenge</span>
        <textarea
          required
          rows={3}
          minLength={10}
          maxLength={600}
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder="What every candidate builds"
        />
      </label>
      <label className="hx-field">
        <span>Brief for candidates (optional)</span>
        <textarea
          rows={2}
          maxLength={2000}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="What you're looking for, how you'll judge it"
        />
      </label>
      <div className="hx-field-row">
        <label className="hx-field">
          <span>Prompts: {prompts}</span>
          <input
            type="range"
            min={1}
            max={20}
            value={prompts}
            onChange={(e) => setPrompts(Number(e.target.value))}
          />
        </label>
        <label className="hx-field">
          <span>Time: {minutes} min</span>
          <input
            type="range"
            min={1}
            max={60}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
        </label>
      </div>
      {error && <p className="hx-err">{error}</p>}
      <div className="hx-sheet-foot">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Creating…" : "Create and get the link →"}
        </button>
      </div>
    </form>
  );
}

function Review({ hiringId, company }: { hiringId: string; company: Company }) {
  const [h, setH] = useState<Hiring | null>(null);
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [open, setOpen] = useState<string>("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [{ data: row }, { data, error: err }] = await Promise.all([
      supabase.from("hx_hiring").select("*").eq("id", hiringId).maybeSingle(),
      supabase.rpc("hx_hiring_candidates", { p_hiring: hiringId }),
    ]);
    setH(row as Hiring | null);
    if (err) setError(errorText(err));
    setCands((data ?? []) as Candidate[]);
  }, [hiringId]);

  useEffect(() => {
    load();
  }, [load]);

  async function rate(c: Candidate, score: number | null, note: string | null) {
    const { error: err } = await supabase.rpc("hx_rate_candidate", {
      p_hiring: hiringId,
      p_candidate: c.user_id,
      p_score: score,
      p_note: note,
    });
    if (err) setError(errorText(err));
    else load();
  }

  const sorted = [...(cands ?? [])].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0),
  );

  return (
    <>
      <Link
        prefetch={false}
        href={`${BASE}/company?c=${company.id}`}
        className="hx-back"
      >
        ← {company.name}
      </Link>
      {h && (
        <header className="hx-co-head">
          <div>
            <span className="hx-kicker">
              {ROLE_LABEL[h.role_kind]} · {h.prompt_limit} prompts ·{" "}
              {mins(h.time_limit_seconds)}
            </span>
            <h1>{h.role_title}</h1>
            <p className="muted">{h.objective}</p>
          </div>
        </header>
      )}
      {error && <p className="hx-err">{error}</p>}
      {cands === null ? (
        <div className="hx-card-ghost" style={{ height: 200 }} />
      ) : cands.length === 0 ? (
        <div className="hx-empty">
          <h2>No candidates yet</h2>
          <p className="muted">
            Send the challenge link. Candidates show up here as soon as they
            start.
          </p>
        </div>
      ) : (
        <div className="hx-cand-list">
          {sorted.map((c) => (
            <CandidateRow
              key={c.hackathon_id}
              c={c}
              open={open === c.hackathon_id}
              onToggle={() =>
                setOpen(open === c.hackathon_id ? "" : c.hackathon_id)
              }
              onRate={rate}
            />
          ))}
        </div>
      )}
    </>
  );
}

function CandidateRow(props: {
  c: Candidate;
  open: boolean;
  onToggle: () => void;
  onRate: (c: Candidate, score: number | null, note: string | null) => void;
}) {
  const { c, open, onToggle, onRate } = props;
  const [note, setNote] = useState(c.my_note ?? "");
  const state =
    c.done_at || c.status === "finished" || c.status === "voting"
      ? "Finished"
      : c.status === "live"
        ? "In progress"
        : c.status;
  return (
    <article className={`hx-cand ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="hx-cand-row"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="hx-avatar">
          {c.display_name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hx-cand-name">
          <strong>{c.display_name}</strong>
          <span className="muted small">
            {c.started_at ? `Started ${ago(c.started_at)}` : "Not started"}
          </span>
        </span>
        <span className="hx-cand-stat">
          <b>{state}</b>
          <small>status</small>
        </span>
        <span className="hx-cand-stat">
          <b>{c.prompts_used}</b>
          <small>prompts</small>
        </span>
        <span className="hx-cand-stat">
          <b>{mins(c.seconds_used)}</b>
          <small>time used</small>
        </span>
        <span className="hx-cand-stat">
          <b className="hx-green">{c.score ?? "–"}</b>
          <small>
            {c.reviews
              ? `${c.reviews} ${c.reviews === 1 ? "review" : "reviews"}`
              : "score"}
          </small>
        </span>
        <span className="hx-cand-chev" aria-hidden>
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && (
        <div className="hx-cand-body">
          <div className="hx-cand-build">
            {c.html ? (
              <BuildFrame
                html={c.html}
                title={`${c.display_name}'s build`}
                className="hx-cand-frame"
              />
            ) : (
              <div className="hx-upload-empty">
                <p className="muted small">No build yet.</p>
              </div>
            )}
          </div>
          <div className="hx-cand-side">
            <span className="hx-kicker">Prompts, in order</span>
            {c.prompts.length ? (
              <ol className="hx-prompt-steps">
                {c.prompts.map((p, i) => (
                  <li key={i}>
                    <b>{i + 1}</b>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted small">No prompts yet.</p>
            )}
            <span className="hx-kicker">Your score</span>
            <div className="hx-stars" role="radiogroup" aria-label="Score">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={c.my_score === n}
                  className={(c.my_score ?? 0) >= n ? "on" : ""}
                  onClick={() => onRate(c, n, note)}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Notes for your team"
            />
            <button
              type="button"
              className="btn btn-small"
              onClick={() => onRate(c, c.my_score, note)}
            >
              Save note
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
