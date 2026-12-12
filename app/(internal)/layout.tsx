"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";
import { NewRequestAlerts, useAwaitingCount } from "@/components/NewRequests";

const items: NavItem[] = [
  { href: "/activity", label: "Home" },
  { href: "/sprints", label: "Sprints" },
  { href: "/requests", label: "Requests" },
  { href: "/work", label: "Work" },
  { href: "/board", label: "Board" },
  { href: "/roadmap", label: "Roadmap" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      <div className="sidebar-user">{me.name || me.email}</div>
      <Link href="/portal" className="link">
        Requester view →
      </Link>
      <button type="button" className="link" onClick={signOut}>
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
      <Sidebar items={navItems} footer={<Footer />} />
      <main className="content">
        <NewRequestAlerts onNew={refresh} />
        {children}
      </main>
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
