"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";

const items: NavItem[] = [
  { href: "/portal", label: "Your requests", icon: "inbox", exact: true },
  { href: "/portal/new", label: "New request", icon: "plus" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      {me.role === "internal" && (
        <Link href="/activity" className="side-link">
          ← Back to workspace
        </Link>
      )}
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

function PreviewBanner() {
  const me = useMe();
  if (me.role !== "internal") return null;
  return (
    <div className="preview-banner">
      This is what clients see. It lists only requests you sent yourself.{" "}
      <Link href="/activity" className="link">
        Back to workspace
      </Link>
    </div>
  );
}

const ALL = ["internal" as const, "external" as const];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow={ALL}>
      <div className="layout">
        <Sidebar items={items} footer={<Footer />} />
        <main className="content">
          <PreviewBanner />
          {children}
        </main>
      </div>
    </RequireRole>
  );
}
