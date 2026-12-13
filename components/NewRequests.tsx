"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// How many requests are waiting for review (status "Submitted").
// Refreshes on a timer, when the window gets focus, and when a request changes.
export function useAwaitingCount() {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    const { count: n } = await supabase
      .from("requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "Submitted");
    setCount(n ?? 0);
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 30000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    const channel = supabase
      .channel("requests-count")
      .on("postgres_changes", { event: "*", schema: "public", table: "requests" }, () => refresh())
      .subscribe();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  return { count, refresh };
}

type Alert = { id: string; key: string; title: string };

// A notice at the top of every internal page when a new request arrives.
// It stays until you dismiss it, so nothing is missed.
export function NewRequestAlerts({ onNew }: { onNew: () => void }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    const channel = supabase
      .channel("requests-new")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "requests" }, (payload) => {
        const row = payload.new as { id: string; key: string; title: string };
        setAlerts((prev) => [{ id: row.id, key: row.key, title: row.title }, ...prev].slice(0, 5));
        onNew();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [onNew]);

  if (alerts.length === 0) return null;

  return (
    <div className="alerts" role="status" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.id} className="alert">
          <span className="alert-text">
            New request <span className="key">{a.key}</span> {a.title}
          </span>
          <Link href="/product-one/requests" className="link" onClick={() => setAlerts((p) => p.filter((x) => x.id !== a.id))}>
            Review
          </Link>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Dismiss ${a.key}`}
            onClick={() => setAlerts((p) => p.filter((x) => x.id !== a.id))}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
