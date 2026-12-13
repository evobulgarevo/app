"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { errorText } from "@/lib/hackathon/format";
import { KIND_LABEL } from "@/lib/hackathon/types";
import { ROLE_LABEL, mins } from "@/lib/hackathon/hiring";
import { useMe } from "@/lib/hackathon/useMe";

type Invite = {
  id: string;
  company: string;
  role_title: string;
  role_kind: string;
  build_kind: string;
  brief: string | null;
  prompt_limit: number;
  time_limit_seconds: number;
  open: boolean;
  attempt: string | null;
};

// A candidate's invite to a company's hiring hackathon. The challenge itself
// stays hidden until the clock starts, so everyone starts equal.
export default function HirePage() {
  const { code } = useParams<{ code: string }>();
  const me = useMe();
  const router = useRouter();
  const [inv, setInv] = useState<Invite | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (me.loading) return;
    supabase.rpc("hx_hiring_public", { p_code: code }).then(({ data }) => {
      const row = (Array.isArray(data) ? data[0] : data) as Invite | undefined;
      setInv(row ?? null);
    });
  }, [code, me.loading, me.signedIn]);

  async function start() {
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_hiring_start", {
      p_code: code,
    });
    if (err) {
      setBusy(false);
      return setError(errorText(err));
    }
    router.push(`${BASE}/h/${data as string}`);
  }

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-hire-page">
        {inv === undefined ? (
          <div className="hx-card-ghost" style={{ height: 320 }} />
        ) : inv === null ? (
          <div className="hx-empty hx-empty-page">
            <h1>This link isn&apos;t valid</h1>
            <p className="muted">Ask the company for a new challenge link.</p>
          </div>
        ) : (
          <section className="hx-hire">
            <span className="hx-kicker">{inv.company} is hiring</span>
            <h1>{inv.role_title}</h1>
            <p className="muted">
              {inv.company} invited you to a hiring hackathon. You&apos;ll get a
              challenge, a few prompts to AI and a clock. They&apos;ll see what
              you build and every prompt you write.
            </p>
            <div className="hx-hire-facts">
              <span>
                <b>{inv.prompt_limit}</b>
                prompts
              </span>
              <span>
                <b>{mins(inv.time_limit_seconds)}</b>
                on the clock
              </span>
              <span>
                <b>{KIND_LABEL[inv.build_kind] ?? "Build"}</b>
                you&apos;ll build
              </span>
              <span>
                <b>{ROLE_LABEL[inv.role_kind] ?? "Role"}</b>
                track
              </span>
            </div>
            {inv.brief && (
              <div className="hx-prd">
                <div className="hx-prd-row">
                  <span className="hx-prd-label">From {inv.company}</span>
                  <p>{inv.brief}</p>
                </div>
              </div>
            )}
            <ul className="hx-hire-rules">
              <li>
                The challenge appears when you start, and the clock starts at
                once.
              </li>
              <li>
                One attempt per person. Your build stays private to you and{" "}
                {inv.company}.
              </li>
              <li>
                Write clear, specific prompts: how you prompt is part of what
                they see.
              </li>
            </ul>
            {inv.attempt ? (
              <button
                type="button"
                className="btn btn-primary hx-hire-go"
                onClick={() => router.push(`${BASE}/h/${inv.attempt}`)}
              >
                Go to your attempt →
              </button>
            ) : !inv.open ? (
              <p className="hx-err">This challenge is closed.</p>
            ) : me.signedIn ? (
              <button
                type="button"
                className="btn btn-primary hx-hire-go"
                disabled={busy}
                onClick={start}
              >
                {busy ? "Starting…" : "Start the challenge →"}
              </button>
            ) : (
              <SignIn label="Sign in to start" />
            )}
            {error && <p className="hx-err">{error}</p>}
          </section>
        )}
        <Footer />
      </main>
    </>
  );
}
