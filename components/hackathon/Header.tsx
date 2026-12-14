"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BASE } from "@/lib/hackathon/base";
import { supabase } from "@/lib/supabase";
import type { Me } from "@/lib/hackathon/useMe";
import { LogoMark } from "./Shapes";
import SignIn from "./SignIn";
import TopBar from "./TopBar";

// The hackathon's side rail, like a game site's: the sections on the left,
// the account at the bottom. On phones it folds into a top bar.
const NAV: {
  href: string;
  label: string;
  icon: React.ReactNode;
  match: (p: string) => boolean;
}[] = [
  {
    href: BASE,
    label: "Play",
    icon: <path d="M8 5.5v13l11-6.5z" />,
    match: (p) => p === BASE || p.startsWith(`${BASE}/h/`),
  },
  {
    href: `${BASE}/builds`,
    label: "Builds",
    icon: (
      <>
        <rect x="4" y="4" width="7" height="7" />
        <rect x="13" y="4" width="7" height="7" />
        <rect x="4" y="13" width="7" height="7" />
        <rect x="13" y="13" width="7" height="7" />
      </>
    ),
    match: (p) => p.startsWith(`${BASE}/builds`) || p.startsWith(`${BASE}/b/`),
  },
  {
    href: `${BASE}/upload`,
    label: "Upload",
    icon: (
      <>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M4 15v4h16v-4" />
      </>
    ),
    match: (p) => p.startsWith(`${BASE}/upload`),
  },
  {
    href: `${BASE}/leaderboard`,
    label: "Leaderboard",
    icon: (
      <>
        <path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z" />
        <path d="M7.5 6H4.5a3 3 0 0 0 3 3.5M16.5 6h3a3 3 0 0 1-3 3.5" />
        <path d="M12 13.5V17M8.5 20h7l-1-3h-5z" />
      </>
    ),
    match: (p) =>
      p.startsWith(`${BASE}/leaderboard`) || p.startsWith(`${BASE}/u/`),
  },
  {
    href: `${BASE}/academy`,
    label: "Academy",
    icon: (
      <>
        <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
        <path d="M6.5 11.5v4.5c3.5 2.2 7.5 2.2 11 0v-4.5" />
      </>
    ),
    match: (p) => p.startsWith(`${BASE}/academy`),
  },
  {
    href: `${BASE}/prompts`,
    label: "Prompts",
    icon: (
      <>
        <path d="M9 6 4 12l5 6" />
        <path d="m15 6 5 6-5 6" />
      </>
    ),
    match: (p) => p.startsWith(`${BASE}/prompts`),
  },
  {
    href: `${BASE}/events`,
    label: "Hackathons",
    icon: (
      <>
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
        <circle cx="12" cy="12" r="5" />
      </>
    ),
    match: (p) => p.startsWith(`${BASE}/events`) || p.startsWith(`${BASE}/e/`),
  },
  {
    href: `${BASE}/company`,
    label: "For companies",
    icon: (
      <>
        <rect x="3.5" y="7.5" width="17" height="12" rx="1.5" />
        <path d="M9 7.5V5.5h6v2M3.5 12.5h17" />
      </>
    ),
    match: (p) =>
      p.startsWith(`${BASE}/company`) || p.startsWith(`${BASE}/hire`),
  },
];

export default function Header({ me }: { me: Me }) {
  const path = usePathname() ?? "";
  return (
    <>
      <aside className="hx-rail">
        <div className="hx-rail-brand">
          {/* Plain link: the BOFFO_ home is the main app, outside this product. */}
          <a className="brand" href="/" aria-label="BOFFO_ home">
            <LogoMark />
            <span className="brand-word">BOFFO_</span>
          </a>
          <Link href={BASE} className="hx-rail-product">
            Prompt Hackathon
          </Link>
        </div>

        <nav className="hx-rail-nav" aria-label="Hackathon">
          {NAV.map((n) => (
            <Link
              key={n.label}
              href={n.href}
              aria-current={n.match(path) ? "page" : undefined}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                {n.icon}
              </svg>
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>

        <div className="hx-rail-account">
          {me.loading ? null : me.signedIn ? (
            <>
              <Link
                href={`${BASE}/u/${me.id}`}
                className="hx-me"
                title="Your profile"
              >
                <span className="hx-avatar">
                  {me.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hx-me-name">{me.name}</span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => supabase.auth.signOut()}
              >
                Sign out
              </button>
            </>
          ) : (
            <SignIn small label="Sign in" />
          )}
        </div>
      </aside>
      <TopBar me={me} />
    </>
  );
}
