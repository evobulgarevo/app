"use client";

import Link from "next/link";
import { RequireRole, signOut } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";
import { NewRequestAlerts, useAwaitingCount } from "@/components/NewRequests";
import CommandPalette from "@/components/CommandPalette";
import Assistant from "@/components/Assistant";

const items: NavItem[] = [
  { href: "/product-one/activity", label: "Home", icon: "home" },
  { href: "/product-one/requests", label: "Requests", icon: "inbox" },
  { href: "/product-one/work", label: "Initiatives", icon: "layers" },
  { href: "/product-one/backlog", label: "Backlog", icon: "list" },
  { href: "/product-one/sprints", label: "Sprints", icon: "sprint" },
  { href: "/product-one/roadmap", label: "Roadmap", icon: "map" },
  { href: "/product-one/docs", label: "Docs", icon: "doc" },
];

function Footer() {
  return (
    <>
      <Link href="/product-one/portal" className="top-menu-link">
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
  const navItems = items.map((i) => (i.href === "/product-one/requests" ? { ...i, badge: count } : i));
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
