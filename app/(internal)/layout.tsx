"use client";

import Link from "next/link";
import { RequireRole, signOut } from "@/lib/auth";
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
  return (
    <>
      <Link href="/portal" className="top-menu-link">
        See the client view
      </Link>
      <button type="button" className="top-menu-link" onClick={signOut}>
        Sign out
      </button>
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { count, refresh } = useAwaitingCount();
  const navItems = items.map((i) => (i.href === "/requests" ? { ...i, badge: count } : i));
  return (
    <div className="layout">
      <Sidebar items={navItems} footer={<Footer />} search />
      <div className="layout-body">
        <main className="content">
          <NewRequestAlerts onNew={refresh} />
          {children}
        </main>
        <Assistant />
      </div>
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
