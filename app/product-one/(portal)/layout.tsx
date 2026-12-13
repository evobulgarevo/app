"use client";

import Link from "next/link";
import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";

const items: NavItem[] = [
  { href: "/product-one/portal", label: "Your requests", icon: "inbox", exact: true },
  { href: "/product-one/portal/new", label: "New request", icon: "plus" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      {me.role === "internal" && (
        <Link href="/product-one/activity" className="top-menu-link">
          Back to workspace
        </Link>
      )}
      <button type="button" className="top-menu-link" onClick={signOut}>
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
      This is what clients see. It lists only requests you sent yourself.{" "}
      <Link href="/product-one/activity" className="link">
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
        <div className="layout-body">
          <main className="content">
            <PreviewBanner />
            {children}
          </main>
        </div>
      </div>
    </RequireRole>
  );
}
