"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homeFor, useMe } from "@/lib/auth";

export default function Home() {
  const me = useMe();
  const router = useRouter();

  useEffect(() => {
    if (me.loading) return;
    router.replace(me.signedIn ? homeFor(me.role) : "/product-one/login");
  }, [me, router]);

  return <p className="muted-line">Loading…</p>;
}
