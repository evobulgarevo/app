"use client";

import { useEffect, useRef, useState } from "react";

// A panel that slides over the right side of the page.
// - Opens and closes with a short GPU transform, so it never reflows the page.
// - Keeps its last content while sliding out, so closing looks as smooth as opening.
// - Closes on Esc or a click outside it. Clicks inside an element marked
//   data-drawer-keep (a list of tasks, for example) switch content instead.
export default function Drawer({
  open,
  onClose,
  label,
  contentKey,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  contentKey?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const last = useRef<React.ReactNode>(children);
  const lastKey = useRef(contentKey);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  if (open) {
    last.current = children;
    lastKey.current = contentKey;
  }

  useEffect(() => {
    if (open) {
      setMounted(true);
      // Two frames: mount off-screen first, then slide in.
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setVisible(false);
    // Unmount after the slide-out, even if transitionend never fires.
    const t = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".overlay")) return;
      closeRef.current();
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || ref.current?.contains(target)) return;
      if (target.closest("[data-drawer-keep], .overlay")) return;
      closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!mounted) return null;

  return (
    <aside ref={ref} className={`drawer ${visible ? "open" : ""}`} aria-label={label} aria-hidden={!open}>
      <div key={lastKey.current} className="drawer-body">
        {open ? children : last.current}
      </div>
    </aside>
  );
}
