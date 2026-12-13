"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ThemeSwitch from "@/components/ThemeSwitch";
import { useMe } from "@/lib/auth";

export type NavIcon = "home" | "inbox" | "layers" | "sprint" | "map" | "plus" | "doc" | "search" | "list" | "spark";
export type NavItem = { href: string; label: string; icon?: NavIcon; badge?: number; exact?: boolean };

// Small line icons, drawn inline so there is nothing to load.
const PATHS: Record<NavIcon, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  inbox: "M3 13l3-8h12l3 8M3 13v6a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6M3 13h5l1.5 3h5L16 13h5",
  layers: "M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5",
  sprint: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4l3 2",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  plus: "M12 5v14M5 12h14",
  doc: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
};

function Icon({ name }: { name: NavIcon }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

// The account menu: who is signed in, the theme, and the links passed in (client view, sign out).
function UserMenu({ children }: { children?: React.ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const name = me.name || me.email || "";
  return (
    <div className="top-user" ref={box}>
      <button type="button" className="top-avatar" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={name || "Account"}>
        <span className="avatar" aria-hidden="true">
          {(name || "?").slice(0, 1).toUpperCase()}
        </span>
      </button>
      {open && (
        <div className="top-menu" role="menu">
          {name && <div className="top-menu-name">{name}</div>}
          <ThemeSwitch />
          <div className="top-menu-links">{children}</div>
        </div>
      )}
    </div>
  );
}

// The main navigation: a row of tabs across the top, like a browser.
export default function Sidebar({ items, footer, search }: { items: NavItem[]; footer?: React.ReactNode; search?: boolean }) {
  const pathname = usePathname();
  const [mod, setMod] = useState("Ctrl ");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
  }, []);

  return (
    <header className="topbar">
      <Link href={items[0]?.href ?? "/"} className="brand">
        <span className="brand-full">BOFFO</span>
        <span className="brand-short">B</span>
        <span className="brand-cursor">_</span>
      </Link>
      <nav className="navtabs" aria-label="Main">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link key={item.href} href={item.href} className={active ? "navtab active" : "navtab"} aria-current={active ? "page" : undefined} title={item.label}>
              {item.icon && <Icon name={item.icon} />}
              <span className="navtab-label">{item.label}</span>
              {item.badge ? (
                <span className="nav-badge" aria-label={`${item.badge} waiting`}>
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
      <div className="top-actions">
        {search && (
          <button type="button" className="top-btn" onClick={() => window.dispatchEvent(new Event("boffo:search"))} title={`Search everything (${mod}K)`}>
            <Icon name="search" />
            <span className="top-btn-label">Search</span>
            <kbd className="nav-kbd">{mod}K</kbd>
          </button>
        )}
        {search && (
          <button type="button" className="top-btn top-ask" onClick={() => window.dispatchEvent(new Event("boffo:ask"))} title={`Ask BOFFO to find or change anything (${mod}J)`}>
            <Icon name="spark" />
            <span className="top-btn-label">Ask BOFFO</span>
            <kbd className="nav-kbd">{mod}J</kbd>
          </button>
        )}
        <UserMenu>{footer}</UserMenu>
      </div>
    </header>
  );
}
