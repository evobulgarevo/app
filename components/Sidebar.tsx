"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type NavItem = { href: string; label: string; badge?: number };

export default function Sidebar({
  items,
  footer,
}: {
  items: NavItem[];
  footer?: React.ReactNode;
}) {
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
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={active ? "nav-link active" : "nav-link"}
                aria-current={active ? "page" : undefined}
              >
                <span>{item.label}</span>
                {item.badge ? <span className="nav-badge" aria-label={`${item.badge} waiting`}>{item.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {footer && <div className="sidebar-foot">{footer}</div>}
    </nav>
  );
}
