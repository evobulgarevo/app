"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export type Role = "internal" | "external";

export type Me = {
  id: string;
  loading: boolean;
  signedIn: boolean;
  role: Role | null;
  email: string;
  name: string;
};

const EMPTY: Me = { id: "", loading: true, signedIn: false, role: null, email: "", name: "" };

// Who is signed in, and their role from the profiles table.
export function useMe(): Me {
  const [me, setMe] = useState<Me>(EMPTY);

  useEffect(() => {
    let active = true;

    async function load() {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) {
        if (active) setMe({ id: "", loading: false, signedIn: false, role: null, email: "", name: "" });
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, email, name")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!active) return;
      setMe({
        id: session.user.id,
        loading: false,
        signedIn: true,
        role: (profile?.role as Role) ?? "external",
        email: profile?.email ?? session.user.email ?? "",
        name: profile?.name ?? "",
      });
    }

    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      load();
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return me;
}

export function homeFor(role: Role | null) {
  return role === "internal" ? "/product-one/activity" : "/product-one/portal";
}

// Sends people who are not signed in to /login, and people who are signed
// in but not allowed here to their own home. The database still enforces
// access; this only keeps the screens right.
export function RequireRole({
  allow,
  children,
}: {
  allow: Role[];
  children: React.ReactNode;
}) {
  const me = useMe();
  const router = useRouter();

  useEffect(() => {
    if (me.loading) return;
    if (!me.signedIn) {
      router.replace("/product-one/login");
    } else if (me.role && !allow.includes(me.role)) {
      router.replace(homeFor(me.role));
    }
  }, [me, allow, router]);

  if (me.loading || !me.signedIn || !me.role || !allow.includes(me.role)) {
    return <p className="muted-line">Loading…</p>;
  }
  return <>{children}</>;
}

export async function signOut() {
  await supabase.auth.signOut();
  window.location.href = "/product-one/login";
}
