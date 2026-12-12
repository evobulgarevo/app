"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";

const items: NavItem[] = [
  { href: "/portal/intro", label: "Introduction" },
  { href: "/portal", label: "My requests" },
  { href: "/portal/new", label: "New request" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      <div className="sidebar-user">{me.name || me.email}</div>
      {me.role === "internal" && (
        <Link href="/work" className="link">
          ← Internal view
        </Link>
      )}
      <button type="button" className="link" onClick={signOut}>
        Sign out
      </button>
    </>
  );
}

function PreviewBanner() {
  const me = useMe();
  if (me.role !== "internal") return null;
  return (
    <div className="preview-banner">
      Previewing the requester view. Your access is still internal, so this shows your own requests only.{" "}
      <Link href="/work" className="link">
        Back to internal view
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
