"use client";

import { useState } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { homeFor, useMe } from "@/lib/auth";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ThemeSwitch from "@/components/ThemeSwitch";

export default function LoginPage() {
  const me = useMe();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me.loading && me.signedIn) router.replace(homeFor(me.role));
  }, [me, router]);

  async function signIn() {
    setError("");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <ThemeSwitch className="login-theme" />
      <div className="login-card">
        <h1 className="brand">BOFFO_</h1>
        <p className="muted-line">Sign in to see your requests or the internal workspace.</p>

        {!supabaseConfigured && (
          <p className="error">
            Sign-in is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and
            NEXT_PUBLIC_SUPABASE_ANON_KEY.
          </p>
        )}

        <button
          type="button"
          className="google"
          onClick={signIn}
          disabled={busy || !supabaseConfigured}
        >
          {busy ? "Redirecting…" : "Continue with Google"}
        </button>

        {error && <p className="error">{error}</p>}
      </div>
    </main>
  );
}
