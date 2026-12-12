"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/initiatives", label: "Initiatives" },
  { href: "/notes", label: "Notes" },
  { href: "/prds", label: "PRDs" },
  { href: "/docs", label: "Docs" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="sidebar-brand">BOFFO_</div>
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
