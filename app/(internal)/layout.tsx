"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";

const items: NavItem[] = [
  { href: "/intro", label: "Introduction" },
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

const INTERNAL = ["internal" as const];

export default function InternalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow={INTERNAL}>
      <div className="layout">
        <Sidebar items={items} footer={<Footer />} />
        <main className="content">{children}</main>
      </div>
    </RequireRole>
  );
}
