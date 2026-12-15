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
  type Prize,
  type RoleKind,
} from "@/lib/hackathon/hiring";
import Wire from "@/components/hackathon/Wire";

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
      <main className="hx-page hx-lp hx-company-page">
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

  const start = signedIn ? (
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
      <button type="submit" className="hx-lp-btn" disabled={busy}>
        {busy ? "Creating…" : "Start free"} <small>→</small>
      </button>
    </form>
  ) : (
    <SignIn label="Sign in to start free" />
  );

  return (
    <>
      <section className="hx-lp-hero hx-co-top">
        <Wire planes={5} hot={2} className="hx-wire-hero" />
        <span className="hx-lp-kicker">
          BOFFO_ for teams<i>Hiring</i>
          <i>Hackathons</i>
        </span>
        <h1>
          <span>Hire by watching people build.</span>
          <span className="dim">Not by reading CVs.</span>
        </h1>
        <p className="hx-lp-sub">
          Run timed AI build challenges for candidates, or host branded
          hackathons for your community. Same brief, same prompts, same clock,
          and every prompt on the record.
        </p>
        <div className="hx-co-start">{start}</div>
        {error && <p className="hx-err">{error}</p>}
        <span className="muted small">
          Free to start · no card needed · upgrade when you need more
        </span>
      </section>

      <section className="hx-lp-stats hx-co-proof" aria-label="Why it works">
        <div>
          <strong>10 min</strong>
          <span>Per candidate</span>
        </div>
        <div>
          <strong>1 link</strong>
          <span>To invite</span>
        </div>
        <div>
          <strong>100%</strong>
          <span>Of prompts recorded</span>
        </div>
        <div>
          <strong>0</strong>
          <span>Setup for candidates</span>
        </div>
      </section>

      <section className="hx-lp-row">
        <div className="hx-lp-row-text">
          <span className="hx-lp-kicker">1.0 Hiring challenges</span>
          <h2>
            See how they think.
            <span className="dim"> Not how they interview.</span>
          </h2>
          <p className="muted">
            Product managers, developers, designers, AI builders: pick the role,
            start from a proven challenge, and send one link. Compare live
            builds, every prompt and the time each took, then score as a team.
          </p>
        </div>
        <div className="hx-lp-panel hx-co-mock">
          <div className="hx-lp-bar">
            <span className="hx-window-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="hx-lp-url">
              Senior Product Manager · 6 candidates
            </span>
          </div>
          {[
            ["A", "Amara K.", "4 prompts", "7m 12s", "4.8"],
            ["J", "Jonas W.", "5 prompts", "9m 40s", "4.3"],
            ["L", "Lina P.", "3 prompts", "6m 05s", "4.1"],
            ["R", "Rafael M.", "5 prompts", "10m 00s", "3.6"],
          ].map(([a, n, p, t, s]) => (
            <div key={n} className="hx-co-mock-row">
              <span className="hx-avatar">{a}</span>
              <strong>{n}</strong>
              <span>{p}</span>
              <span>{t}</span>
              <b>★ {s}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="hx-lp-row hx-lp-row-flip">
        <div className="hx-lp-panel hx-co-mock">
          <div className="hx-lp-bar">
            <span className="hx-window-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="hx-lp-url">boffo.ai/e/spring-sprint</span>
          </div>
          <div className="hx-co-mock-event">
            <span className="hx-lp-kicker">
              Your company presents<i className="hx-ev-status live">● Live</i>
            </span>
            <strong>Spring AI Build Sprint</strong>
            <span className="muted">Build a climate tool in 15 minutes</span>
            <div className="hx-co-mock-prizes">
              <span>
                <b>1st</b> $1,000
              </span>
              <span>
                <b>2nd</b> $500
              </span>
              <span>
                <b>3rd</b> $250
              </span>
            </div>
          </div>
        </div>
        <div className="hx-lp-row-text">
          <span className="hx-lp-kicker">2.0 Partner hackathons</span>
          <h2>
            Host a hackathon.
            <span className="dim"> We run the rest.</span>
          </h2>
          <p className="muted">
            A branded public event page with your challenge, prizes and dates.
            Entrants join with one link, every entry becomes a landing page the
            crowd can vote on, pump and back with $1, and you announce the
            winners.
          </p>
        </div>
      </section>

      <section className="hx-lp-section">
        <div className="hx-lp-head">
          <span className="hx-lp-kicker">3.0 How it works</span>
          <h2>Three steps. No setup.</h2>
        </div>
        <div className="hx-feature-grid">
          {[
            [
              "01",
              "Create",
              "Pick a role or write a brief. Set the prompt limit and the clock.",
            ],
            [
              "02",
              "Invite",
              "Share one link. People sign in and start; nothing to install.",
            ],
            [
              "03",
              "Decide",
              "Review builds, prompts and time side by side. Score, note, pick.",
            ],
          ].map(([n, t, d]) => (
            <article key={n} className="hx-feature">
              <span className="hx-feature-n">{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hx-lp-section" id="pricing">
        <div className="hx-lp-head">
          <span className="hx-lp-kicker">Pricing</span>
          <h2>
            Start free.
            <span className="dim"> Upgrade when it works.</span>
          </h2>
        </div>
        <div className="hx-tiers">
          <div className="hx-tier">
            <span className="hx-lp-kicker">Trial</span>
            <strong>
              $0<small>forever</small>
            </strong>
            <p className="muted">Try it on one real role.</p>
            <ul>
              <li>{TRIAL.challenges} open hiring challenge</li>
              <li>Up to {TRIAL.candidates} candidates</li>
              <li>1 hackathon, up to 25 entrants</li>
              <li>Builds, prompts and timings</li>
            </ul>
          </div>
          <div className="hx-tier is-featured">
            <span className="hx-tier-flag">Most popular</span>
            <span className="hx-lp-kicker">Team</span>
            <strong>
              ${TEAM_PRICE}
              <small>/ month</small>
            </strong>
            <p className="muted">For teams hiring and hosting every month.</p>
            <ul>
              <li>Unlimited hiring challenges</li>
              <li>Unlimited candidates</li>
              <li>Unlimited hackathons and entrants</li>
              <li>Team scoring, notes and winners</li>
              <li>Cancel any time</li>
            </ul>
          </div>
          <div className="hx-tier">
            <span className="hx-lp-kicker">Enterprise</span>
            <strong>
              Custom<small>annual</small>
            </strong>
            <p className="muted">For hiring at scale and flagship events.</p>
            <ul>
              <li>Everything in Team</li>
              <li>Custom challenges and branding</li>
              <li>Priority support</li>
              <li>Invoiced billing</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="hx-lp-payband hx-co-final">
        <span className="hx-lp-kicker">Get started</span>
        <h2>
          Your next hire is one link away.
          <span className="dim"> Start free today.</span>
        </h2>
        <div className="hx-co-start">{start}</div>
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
  const search = useSearchParams();
  const [tab, setTab] = useState<"hiring" | "event">(
    search.get("tab") === "events" ? "event" : "hiring",
  );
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
      `${window.location.origin}${BASE}/${h.mode === "event" ? "e" : "hire"}/${h.code}`,
    );
    setCopied(h.id);
    window.setTimeout(() => setCopied(""), 2000);
  }

  const shown = list.filter((h) => (h.mode ?? "hiring") === tab);
  const isEvent = tab === "event";

  return (
    <>
      <header className="hx-co-head">
        <div>
          <span className="hx-kicker">
            {isEvent ? "Partner hackathons" : "Hiring hackathons"}
          </span>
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
            {isEvent ? "+ New hackathon" : "+ New challenge"}
          </button>
        </div>
      </header>
      <div className="hx-tabs hx-co-tabs" role="tablist" aria-label="Kind">
        {(["hiring", "event"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => {
              setTab(k);
              setCreating(false);
            }}
          >
            {k === "hiring" ? "Hiring challenges" : "Hackathons you host"}
          </button>
        ))}
      </div>
      {company.plan === "trial" && (
        <p className="muted small hx-co-limit">
          Trial: {TRIAL.challenges} open challenge, up to {TRIAL.candidates}{" "}
          candidates each.
        </p>
      )}
      {error && <p className="hx-err">{error}</p>}

      {creating && isEvent && (
        <NewEvent
          company={company}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            load();
          }}
        />
      )}
      {creating && !isEvent && (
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

      {shown.length === 0 && !creating ? (
        <div className="hx-empty">
          <h2>
            {isEvent
              ? "Host your first hackathon"
              : "Create your first hiring challenge"}
          </h2>
          <p className="muted">
            {isEvent
              ? "A branded, public hackathon page with your challenge, prizes and dates. Everyone enters with one link, entries are public, and you pick the winners."
              : "Pick a role, set the challenge and the clock, then send candidates one link."}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreating(true)}
          >
            {isEvent ? "+ New hackathon" : "+ New challenge"}
          </button>
        </div>
      ) : (
        <div className="hx-co-list">
          {shown.map((h) => (
            <article
              key={h.id}
              className={`hx-co-card ${h.open ? "" : "is-closed"}`}
            >
              <div className="hx-co-card-top">
                <span className="hx-watch-kind">
                  {h.mode === "event"
                    ? "Hackathon"
                    : (ROLE_LABEL[h.role_kind] ?? "Role")}
                  <span className="hx-watch-tag">
                    {h.open ? "Open" : "Closed"}
                  </span>
                </span>
                <span className="muted small">{ago(h.created_at)}</span>
              </div>
              <h3>
                {h.mode === "event" ? (h.title ?? h.role_title) : h.role_title}
              </h3>
              <p className="muted">{h.objective}</p>
              <div className="hx-co-meta">
                <span>
                  <b>{counts[h.id] ?? 0}</b>{" "}
                  {h.mode === "event" ? "entrants" : "candidates"}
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
                  {BASE}/{h.mode === "event" ? "e" : "hire"}/{h.code}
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
                  {h.mode === "event"
                    ? "Entries & winners →"
                    : "Review candidates →"}
                </Link>
                {h.mode === "event" && (
                  <Link
                    prefetch={false}
                    className="btn btn-small"
                    href={`${BASE}/e/${h.code}`}
                  >
                    Event page ↗
                  </Link>
                )}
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

  async function toggleWinner(uid: string) {
    if (!h) return;
    const cur = h.winners ?? [];
    const next = cur.includes(uid)
      ? cur.filter((x) => x !== uid)
      : [...cur, uid];
    const { error: err } = await supabase.rpc("hx_set_event_winners", {
      p_event: h.id,
      p_users: next,
    });
    if (err) setError(errorText(err));
    else setH({ ...h, winners: next });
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
              winner={
                h?.mode === "event"
                  ? (h.winners ?? []).includes(c.user_id)
                  : undefined
              }
              onWinner={() => toggleWinner(c.user_id)}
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
  winner?: boolean;
  onWinner?: () => void;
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
            {props.winner !== undefined && (
              <button
                type="button"
                className={`hx-winner-btn ${props.winner ? "on" : ""}`}
                onClick={props.onWinner}
              >
                {props.winner ? "🏆 Winner" : "Mark as winner"}
              </button>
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

// Host a public hackathon: a branded event page, prizes, dates, one entry link.
function NewEvent({
  company,
  onClose,
  onCreated,
}: {
  company: Company;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [objective, setObjective] = useState("");
  const [brief, setBrief] = useState("");
  const [build, setBuild] = useState("app");
  const [prompts, setPrompts] = useState(5);
  const [minutes, setMinutes] = useState(15);
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [website, setWebsite] = useState("");
  const [prizes, setPrizes] = useState<Prize[]>([
    { place: "1st", reward: "" },
    { place: "2nd", reward: "" },
    { place: "3rd", reward: "" },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("hx_create_event", {
      p_company: company.id,
      p_title: title,
      p_tagline: tagline,
      p_brief: brief,
      p_objective: objective,
      p_build_kind: build,
      p_prompt_limit: prompts,
      p_time_limit_seconds: minutes * 60,
      p_starts: starts ? new Date(starts).toISOString() : null,
      p_ends: ends ? new Date(ends).toISOString() : null,
      p_prizes: prizes.filter((p) => p.reward.trim()),
      p_website: website,
    });
    setBusy(false);
    if (err) return setError(errorText(err));
    onCreated();
  }

  return (
    <form className="hx-co-new" onSubmit={submit}>
      <div className="hx-sheet-head">
        <div>
          <span className="hx-kicker">New hackathon</span>
          <h2>Host a hackathon on BOFFO_</h2>
        </div>
        <button type="button" className="btn btn-small" onClick={onClose}>
          Cancel
        </button>
      </div>
      <div className="hx-field-row">
        <label className="hx-field">
          <span>Name</span>
          <input
            required
            minLength={3}
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Spring AI Build Sprint"
          />
        </label>
        <label className="hx-field">
          <span>Tagline</span>
          <input
            maxLength={160}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Build a climate tool in 15 minutes"
          />
        </label>
      </div>
      <label className="hx-field">
        <span>The challenge everyone builds</span>
        <textarea
          required
          rows={3}
          minLength={10}
          maxLength={600}
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder="Build an app that helps a household cut its energy bill, with a clear before and after."
        />
      </label>
      <label className="hx-field">
        <span>About the event (optional)</span>
        <textarea
          rows={2}
          maxLength={2000}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="Who's running it, how entries are judged, anything entrants should know"
        />
      </label>
      <div className="hx-field-row">
        <label className="hx-field">
          <span>Opens</span>
          <input
            type="datetime-local"
            value={starts}
            onChange={(e) => setStarts(e.target.value)}
          />
        </label>
        <label className="hx-field">
          <span>Closes</span>
          <input
            type="datetime-local"
            value={ends}
            onChange={(e) => setEnds(e.target.value)}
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
      <div className="hx-field">
        <span>Prizes (optional)</span>
        <div className="hx-feature-edit">
          {prizes.map((p, i) => (
            <div key={i} className="hx-prize-edit">
              <b>{p.place}</b>
              <input
                maxLength={120}
                value={p.reward}
                onChange={(e) =>
                  setPrizes(
                    prizes.map((x, j) =>
                      j === i ? { ...x, reward: e.target.value } : x,
                    ),
                  )
                }
                placeholder={
                  i === 0 ? "$500 and a feature on our blog" : "Prize"
                }
              />
            </div>
          ))}
        </div>
      </div>
      <label className="hx-field">
        <span>Your website (optional)</span>
        <input
          inputMode="url"
          maxLength={300}
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          placeholder="https://"
        />
      </label>
      {error && <p className="hx-err">{error}</p>}
      <div className="hx-sheet-foot">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Creating…" : "Create the hackathon →"}
        </button>
      </div>
    </form>
  );
}
