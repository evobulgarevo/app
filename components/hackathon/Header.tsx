"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeSwitch from "@/components/ThemeSwitch";
import { BASE } from "@/lib/hackathon/base";
import { supabase } from "@/lib/supabase";
import type { Me } from "@/lib/hackathon/useMe";

export default function Header({ me }: { me: Me }) {
  const path = usePathname();
  const onFeed = path?.startsWith(`${BASE}/feed`);
  return (
    <header className="hx-top">
      <div className="hx-top-left">
        {/* Plain link: the BOFFO_ home is the main app, outside this product. */}
        <a className="brand" href="/">
          BOFFO_
        </a>
        <span className="hx-top-sep">/</span>
        <Link href={BASE} className="hx-top-title">
          Prompt Hackathon
        </Link>
        <nav className="hx-nav" aria-label="Hackathon">
          <Link href={BASE} aria-current={!onFeed ? "page" : undefined}>
            Play
          </Link>
          <Link href={`${BASE}/feed`} aria-current={onFeed ? "page" : undefined}>
            Builds
          </Link>
        </nav>
      </div>
      <div className="hx-top-right">
        <ThemeSwitch />
        {me.signedIn && (
          <>
            <span className="hx-me">{me.name}</span>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => supabase.auth.signOut()}>
              Sign out
            </button>
          </>
        )}
      </div>
    </header>
  );
}
