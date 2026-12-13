"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";
import { NewRequestAlerts, useAwaitingCount } from "@/components/NewRequests";
import CommandPalette from "@/components/CommandPalette";
import Assistant from "@/components/Assistant";

const items: NavItem[] = [
  { href: "/activity", label: "Home", icon: "home" },
  { href: "/requests", label: "Requests", icon: "inbox" },
  { href: "/work", label: "Initiatives", icon: "layers" },
  { href: "/backlog", label: "Backlog", icon: "list" },
  { href: "/sprints", label: "Sprints", icon: "sprint" },
  { href: "/roadmap", label: "Roadmap", icon: "map" },
  { href: "/docs", label: "Docs", icon: "doc" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      <Link href="/portal" className="side-link">
        See the client view
      </Link>
      <div className="side-user">
        <span className="avatar" aria-hidden="true">
          {(me.name || me.email || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="side-user-name">{me.name || me.email}</span>
        <button type="button" className="side-link" onClick={signOut}>
          Sign out
        </button>
      </div>
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { count, refresh } = useAwaitingCount();
  const navItems = items.map((i) => (i.href === "/requests" ? { ...i, badge: count } : i));
  return (
    <div className="layout">
      <Sidebar items={navItems} footer={<Footer />} search />
      <main className="content">
        <NewRequestAlerts onNew={refresh} />
        {children}
      </main>
      <Assistant />
      <CommandPalette />
    </div>
  );
}

const INTERNAL = ["internal" as const];

export default function InternalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow={INTERNAL}>
      <Shell>{children}</Shell>
    </RequireRole>
  );
}
