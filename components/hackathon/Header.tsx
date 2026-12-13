"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BASE } from "@/lib/hackathon/base";
import { supabase } from "@/lib/supabase";
import type { Me } from "@/lib/hackathon/useMe";
import { LogoMark } from "./Shapes";
import SignIn from "./SignIn";

export default function Header({ me }: { me: Me }) {
  const path = usePathname();
  const onFeed = path?.startsWith(`${BASE}/feed`);
  return (
    <header className="hx-top">
      <div className="hx-top-inner">
        <div className="hx-top-left">
          {/* Plain link: the BOFFO_ home is the main app, outside this product. */}
          <a className="brand" href="/" aria-label="BOFFO_ home">
            <LogoMark />
            <span className="brand-word">BOFFO_</span>
          </a>
          <span className="hx-top-sep" aria-hidden>
            /
          </span>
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
          {me.loading ? null : me.signedIn ? (
            <>
              <span className="hx-me">
                <span className="hx-avatar">{me.name.slice(0, 1).toUpperCase()}</span>
                <span className="hx-me-name">{me.name}</span>
              </span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => supabase.auth.signOut()}>
                Sign out
              </button>
            </>
          ) : (
            <SignIn small label="Sign in" />
          )}
        </div>
      </div>
    </header>
  );
}
