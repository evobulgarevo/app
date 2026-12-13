"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";

// Google sends the player back here; the Supabase client finishes sign-in.
export default function AuthCallback() {
  const router = useRouter();
  useEffect(() => {
    let next = BASE;
    try {
      next = sessionStorage.getItem("hx-after-login") || BASE;
      sessionStorage.removeItem("hx-after-login");
    } catch {
      /* ignore */
    }
    supabase.auth.getSession().then(() => router.replace(next));
  }, [router]);
  return <p className="center muted">Signing you in…</p>;
}
