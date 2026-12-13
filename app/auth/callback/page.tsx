"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Google sends the user back here. The Supabase client exchanges the code
// for a session; then we send the user to their home screen.
export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(() => router.replace("/product-one"));
  }, [router]);

  return <p className="muted-line">Signing you in…</p>;
}
