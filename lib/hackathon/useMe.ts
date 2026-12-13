"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Me = { loading: boolean; signedIn: boolean; id: string; name: string };

export function useMe(): Me {
  const [me, setMe] = useState<Me>({ loading: true, signedIn: false, id: "", name: "" });

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!active) return;
      if (!user) {
        setMe({ loading: false, signedIn: false, id: "", name: "" });
        return;
      }
      const meta = user.user_metadata ?? {};
      setMe({
        loading: false,
        signedIn: true,
        id: user.id,
        name: meta.full_name || meta.name || (user.email ?? "").split("@")[0] || "Player",
      });
    }
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return me;
}

export async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}
