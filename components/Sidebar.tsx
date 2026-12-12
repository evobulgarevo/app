"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const items = [
  { href: "/initiatives", label: "Initiatives" },
  { href: "/feed", label: "Feed" },
  { href: "/kanban", label: "Kanban" },
  { href: "/notes", label: "Notes" },
  { href: "/prds", label: "PRDs" },
  { href: "/docs", label: "Docs" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);

  if (!open) {
    return (
      <aside className="sidebar collapsed">
        <button
          type="button"
          className="sidebar-toggle"
          aria-label="Show menu"
          title="Show menu"
          onClick={() => setOpen(true)}
        >
          ☰
        </button>
      </aside>
    );
  }

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="sidebar-head">
        <span className="sidebar-brand">BOFFO_</span>
        <button
          type="button"
          className="sidebar-toggle"
          aria-label="Hide menu"
          title="Hide menu"
          onClick={() => setOpen(false)}
        >
          ‹
        </button>
      </div>
      <ul>
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={active ? "nav-link active" : "nav-link"}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
