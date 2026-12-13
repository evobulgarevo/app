"use client";

import { useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";

export default function SignIn({
  label = "Sign in with Google to play",
  small = false,
}: {
  label?: string;
  small?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    setBusy(true);
    setError("");
    try {
      sessionStorage.setItem("hx-after-login", window.location.pathname);
    } catch {
      /* ignore */
    }
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${BASE}/auth/callback` },
    });
    if (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="signin">
      <button type="button" className={`btn btn-primary ${small ? "btn-small" : "btn-big"}`} onClick={go} disabled={busy || !supabaseConfigured}>
        {busy ? "Redirecting…" : label}
      </button>
      {!supabaseConfigured && <p className="hx-err">Sign-in is not configured.</p>}
      {error && <p className="hx-err">{error}</p>}
    </div>
  );
}
