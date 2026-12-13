"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Ask BOFFO: a chat panel on the right that can look things up and change them.
// Open it from the sidebar or with Ctrl/⌘ J. It stays open while you move between pages.

type Line = { role: "user" | "assistant"; text: string; steps: string[]; error?: boolean };

const STORE = "boffo-assistant";
const SUGGESTIONS = [
  "What is left in this sprint?",
  "Which client requests need a reply?",
  "Create a task to add CSV export under the reporting initiative",
  "Move everything still open in the current sprint to the next one",
];

// Tell every page on screen to load its data again.
export function announceChange() {
  window.dispatchEvent(new Event("boffo:changed"));
}

function Text({ text }: { text: string }) {
  // Plain text with **bold** and line breaks; nothing else is interpreted.
  const parts = text.trim().split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p.replace(/^#+\s/gm, "")}</span>,
      )}
    </>
  );
}

export default function Assistant() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Keep the conversation across reloads in this tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
      if (saved?.lines && saved?.history) {
        setLines(saved.lines);
        setHistory(saved.history);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (busy) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ lines, history }));
    } catch {}
  }, [lines, history, busy]);

  useEffect(() => {
    const show = () => {
      setOpen(true);
      setTimeout(() => boxRef.current?.focus(), 30);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => {
          if (!o) setTimeout(() => boxRef.current?.focus(), 30);
          return !o;
        });
      } else if (e.key === "Escape" && document.activeElement === boxRef.current) {
        setOpen(false);
      }
    };
    window.addEventListener("boffo:ask", show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("boffo:ask", show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("ask-open", open);
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lines]);

  function patchLast(fn: (l: Line) => Line) {
    setLines((prev) => prev.map((l, i) => (i === prev.length - 1 ? fn(l) : l)));
  }

  async function send(textIn?: string) {
    const text = (textIn ?? input).trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    setLines((prev) => [...prev, { role: "user", text, steps: [] }, { role: "assistant", text: "", steps: [] }]);
    const before = history;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ messages: [...before, { role: "user", content: text }], page: (window.location.pathname + window.location.search).replace(/^\/product-one/, "") }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        patchLast((l) => ({ ...l, text: err.error ?? "The assistant is not available right now.", error: true }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const raw = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!raw.trim()) continue;
          const ev = JSON.parse(raw) as { t: string; v?: string; path?: string; messages?: unknown[]; changed?: boolean };
          if (ev.t === "text") patchLast((l) => ({ ...l, text: l.text + (ev.v ?? "") }));
          else if (ev.t === "tool") patchLast((l) => ({ ...l, steps: [...l.steps, ev.v ?? ""] }));
          else if (ev.t === "changed") announceChange();
          else if (ev.t === "open" && ev.path) router.push("/product-one" + ev.path);
          else if (ev.t === "done" && ev.messages) setHistory(ev.messages);
          else if (ev.t === "error") patchLast((l) => ({ ...l, text: (l.text ? l.text + "\n\n" : "") + (ev.v ?? "Something went wrong."), error: true }));
        }
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") patchLast((l) => ({ ...l, text: (l.text ? l.text + "\n\n" : "") + "Stopped.", error: true }));
      else patchLast((l) => ({ ...l, text: "Could not reach the assistant. Check your connection.", error: true }));
    } finally {
      abortRef.current = null;
      setBusy(false);
      setTimeout(() => boxRef.current?.focus(), 30);
    }
  }

  function reset() {
    abortRef.current?.abort();
    setLines([]);
    setHistory([]);
    setInput("");
    boxRef.current?.focus();
  }

  if (!open) return null;

  return (
    <aside className="ask" aria-label="Ask BOFFO">
      <header className="ask-head">
        <span className="ask-title">Ask BOFFO</span>
        <span className="spacer" />
        {lines.length > 0 && (
          <button type="button" className="ask-icon-btn" onClick={reset} title="Start a new conversation">
            New chat
          </button>
        )}
        <button type="button" className="ask-icon-btn" onClick={() => setOpen(false)} title="Close (Ctrl/⌘ J)" aria-label="Close">
          ✕
        </button>
      </header>

      <div className="ask-body">
        {lines.length === 0 ? (
          <div className="ask-empty">
            <p>Ask about anything on the board, or tell me what to change. I can create, update, plan and move work, requests, sprints and docs.</p>
            <ul>
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => send(s)}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          lines.map((l, i) => (
            <div key={i} className={`ask-line ask-${l.role} ${l.error ? "is-error" : ""}`}>
              {l.steps.length > 0 && (
                <ul className="ask-steps">
                  {l.steps.map((s, j) => (
                    <li key={j}>{s}</li>
                  ))}
                </ul>
              )}
              {l.text.trim() ? (
                <div className="ask-text">
                  <Text text={l.text} />
                </div>
              ) : (
                l.role === "assistant" && busy && i === lines.length - 1 && <div className="ask-thinking">Thinking…</div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          ref={boxRef}
          className="ask-input"
          rows={2}
          placeholder={busy ? "Working…" : "Ask or tell BOFFO what to do"}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="ask-form-row">
          <span className="ask-hint">{pathname ? "Enter to send · Shift+Enter for a new line" : ""}</span>
          {busy ? (
            <button type="button" className="btn btn-small" onClick={() => abortRef.current?.abort()}>
              Stop
            </button>
          ) : (
            <button type="submit" className="btn btn-small btn-primary" disabled={!input.trim()}>
              Send
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
