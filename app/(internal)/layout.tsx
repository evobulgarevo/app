"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";
import { NewRequestAlerts, useAwaitingCount } from "@/components/NewRequests";

const items: NavItem[] = [
  { href: "/work", label: "Work" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/board", label: "Board" },
  { href: "/requests", label: "Requests" },
  { href: "/docs", label: "Docs" },
  { href: "/activity", label: "Activity" },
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
