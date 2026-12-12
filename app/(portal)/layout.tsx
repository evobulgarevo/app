"use client";

import { RequireRole, signOut, useMe } from "@/lib/auth";
import Sidebar, { NavItem } from "@/components/Sidebar";

const items: NavItem[] = [
  { href: "/portal", label: "My requests" },
  { href: "/portal/new", label: "New request" },
];

function Footer() {
  const me = useMe();
  return (
    <>
      <div className="sidebar-user">{me.name || me.email}</div>
      <button type="button" className="link" onClick={signOut}>
        Sign out
      </button>
    </>
  );
}

const ALL = ["internal" as const, "external" as const];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allow={ALL}>
      <div className="layout">
        <Sidebar items={items} footer={<Footer />} />
        <main className="content">{children}</main>
      </div>
    </RequireRole>
  );
}
