"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Block, Doc, DocMeta, TEMPLATES, Template, block, loadDoc, saveDoc, useDocs } from "@/lib/docs";
import { byKey, useWork } from "@/lib/board";
import { QuickAdd } from "@/components/ui";
import BlockEditor from "@/components/BlockEditor";

// Pages are grouped by the kind their title starts with, e.g. "PRD: Client portal".
const KINDS = [
  { id: "prd", title: "PRDs", prefix: /^prd:\s*/i },
  { id: "spec", title: "Specs", prefix: /^spec:\s*/i },
  { id: "decision", title: "Decisions", prefix: /^decision:\s*/i },
  { id: "meeting", title: "Meeting notes", prefix: /^meeting:\s*/i },
];

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function setUrl(id: string | null) {
  window.history.replaceState(null, "", id ? `/product-one/docs?page=${id}` : "/product-one/docs");
}

type Ini = { id: string; key: string; title: string };

// Docs: one flat list of pages on the left, the open page on the right.
export default function DocsPage() {
  const docsApi = useDocs();
  const work = useWork();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const booted = useRef(false);
  const params = useSearchParams();
  const linked = params.get("page");

  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);
  const iniById = useMemo(() => new Map(initiatives.map((i) => [i.id, i])), [initiatives]);

  // Newest pages first.
  const pages = useMemo(() => [...docsApi.docs].sort((a, b) => b.position - a.position), [docsApi.docs]);

  useEffect(() => {
    if (booted.current || !docsApi.loaded) return;
    booted.current = true;
    const fromUrl = new URLSearchParams(window.location.search).get("page");
    const start = fromUrl && pages.some((d) => d.id === fromUrl) ? fromUrl : pages[0]?.id ?? null;
    if (start) select(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docsApi.loaded]);

  // Follow links to a page, e.g. from search, while Docs is already open.
  useEffect(() => {
    if (docsApi.loaded && linked && linked !== selectedId && docsApi.docs.some((d) => d.id === linked)) setSelectedId(linked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, docsApi.loaded]);

  function select(id: string) {
    setSelectedId(id);
    setUrl(id);
  }

  async function newPage(title: string) {
    const id = await docsApi.create({ title, position: Date.now() / 1000 });
    if (id) select(id);
  }

  async function removePage(d: DocMeta) {
    if (!window.confirm(`Delete “${d.title || "Untitled"}”? This cannot be undone.`)) return;
    const rest = pages.filter((x) => x.id !== d.id);
    await docsApi.remove(d.id);
    const next = rest[0]?.id ?? null;
    setSelectedId(next);
    setUrl(next);
  }

  const q = query.trim().toLowerCase();
  const filtered = q ? pages.filter((d) => (d.title || "Untitled").toLowerCase().includes(q)) : pages;
  const sel = selectedId;
  const selected = pages.find((d) => d.id === sel);
  const kindOf = (d: DocMeta) => KINDS.find((k) => k.prefix.test(d.title)) ?? null;
  const groups = [
    ...KINDS.map((k) => ({ id: k.id, title: k.title, list: filtered.filter((d) => kindOf(d)?.id === k.id) })),
    { id: "other", title: "Other pages", list: filtered.filter((d) => !kindOf(d)) },
  ].filter((g) => g.list.length > 0);

  return (
    <div className="ini">
      <aside className="ini-side" aria-label="Pages">
        <div className="ini-side-head">
          <h1>Docs</h1>
        </div>
        <QuickAdd placeholder="New page" label="New page title" onAdd={newPage} />
        {pages.length > 6 && (
          <input type="search" className="search slim-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages" aria-label="Search pages" />
        )}
        {groups.map((g) => (
          <div key={g.id} className="slim-group">
            <h2 className="slim-group-title">
              {g.title}
              <span>{g.list.length}</span>
            </h2>
            <ul className="slim-list">
              {g.list.map((d) => {
                const ini = d.initiative_id ? iniById.get(d.initiative_id) : undefined;
                const k = kindOf(d);
                const raw = (k ? d.title.replace(k.prefix, "") : d.title) || "Untitled";
                const name = raw.charAt(0).toUpperCase() + raw.slice(1);
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      className={`slim-item ${sel === d.id ? "active" : ""}`}
                      title={ini ? `${d.title || "Untitled"} · ${ini.key} ${ini.title}` : d.title || "Untitled"}
                      onClick={() => select(d.id)}
                    >
                      <span className="slim-title">{name}</span>
                      {ini && <span className="slim-count">{ini.key}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {q && filtered.length === 0 && <p className="slim-empty">No pages match.</p>}
      </aside>

      <section className="ini-main">
        {docsApi.error && <p className="error">{docsApi.error}</p>}
        {docsApi.loaded && !selected && (
          <div className="empty-state">
            <h2>Write it down</h2>
            <p>PRDs, specs, meeting notes and decisions. Type a title on the left to start a page.</p>
          </div>
        )}
        {selected && (
          <DocView
            key={selected.id}
            meta={selected}
            initiatives={initiatives}
            onMeta={(patch) => docsApi.patchMeta(selected.id, patch)}
            onRemove={() => removePage(selected)}
          />
        )}
      </section>
    </div>
  );
}

type Patch = Partial<Pick<Doc, "title" | "content" | "initiative_id">>;

function DocView({ meta, initiatives, onMeta, onRemove }: { meta: DocMeta; initiatives: Ini[]; onMeta: (patch: Partial<DocMeta>) => void; onRemove: () => void }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [title, setTitle] = useState(meta.title);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [editorKey, setEditorKey] = useState(0);
  const pending = useRef<Patch>({});
  const timer = useRef<number | undefined>(undefined);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    loadDoc(meta.id).then((d) => {
      if (!active || !d) return;
      setDoc(d);
      setTitle(d.title);
      if (!d.title) window.setTimeout(() => titleRef.current?.focus(), 30);
    });
    return () => {
      active = false;
    };
  }, [meta.id]);

  // Save shortly after you stop typing, and right away when you leave.
  async function flush() {
    window.clearTimeout(timer.current);
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    setStatus("saving");
    const err = await saveDoc(meta.id, patch);
    if (err) {
      pending.current = { ...patch, ...pending.current };
      setStatus("error");
      timer.current = window.setTimeout(flush, 3000);
      return;
    }
    setStatus("saved");
    onMeta({ updated_at: new Date().toISOString() });
  }

  function queue(patch: Patch, delay = 600) {
    pending.current = { ...pending.current, ...patch };
    setStatus("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, delay);
  }

  useEffect(() => {
    const onLeave = () => {
      if (Object.keys(pending.current).length) void flush();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("beforeunload", onLeave);
      onLeave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [title, doc]);

  function applyTemplate(t: Template) {
    const blocks = t.blocks();
    const nextTitle = title || t.title;
    setTitle(nextTitle);
    onMeta({ title: nextTitle });
    setDoc((d) => (d ? { ...d, content: blocks } : d));
    setEditorKey((k) => k + 1);
    queue({ title: nextTitle, content: blocks }, 0);
  }

  if (!doc) return <article className="doc doc-page" aria-busy="true" />;

  const empty = !doc.content?.length || (doc.content.length === 1 && !doc.content[0].text);
  const linked = initiatives.find((i) => i.id === (doc.initiative_id ?? ""));

  return (
    <article className="doc doc-page">
      <textarea
        ref={titleRef}
        className="doc-page-title"
        rows={1}
        value={title}
        placeholder="Untitled"
        aria-label="Page title"
        onChange={(e) => {
          const t = e.target.value.replace(/\n/g, "");
          setTitle(t);
          onMeta({ title: t });
          queue({ title: t });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (document.querySelector(".editor .blk-text") as HTMLElement | null)?.focus();
          }
        }}
      />

      <div className="doc-bar doc-meta-row">
        <span className="field-label">Initiative</span>
        <select
          className={`chip-select ${linked ? "has-value" : ""}`}
          value={doc.initiative_id ?? ""}
          onChange={(e) => {
            const v = e.target.value || null;
            setDoc({ ...doc, initiative_id: v });
            onMeta({ initiative_id: v });
            queue({ initiative_id: v }, 0);
          }}
          aria-label="Linked initiative"
        >
          <option value="">No initiative</option>
          {initiatives.map((i) => (
            <option key={i.id} value={i.id}>
              {i.key} · {i.title}
            </option>
          ))}
        </select>
        {linked && (
          <Link href={`/product-one/work?item=${linked.id}`} className="link field-note">
            Open {linked.key}
          </Link>
        )}
        <span className="spacer" />
        <span className={`save-state ${status}`}>
          {status === "saving"
            ? "Saving…"
            : status === "error"
              ? "Not saved, retrying"
              : `Edited ${ago(meta.updated_at)}${doc.editor ? ` by ${doc.editor.name || doc.editor.email}` : ""}`}
        </span>
      </div>

      {empty && (
        <div className="templates">
          <span className="label">Start from a template, or just write</span>
          <div className="template-grid">
            {TEMPLATES.map((t) => (
              <button key={t.key} type="button" className="template" onClick={() => applyTemplate(t)}>
                <span className="template-label">{t.label}</span>
                <span className="template-hint">{t.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <BlockEditor
        key={editorKey}
        initial={doc.content?.length ? doc.content : [block("p")]}
        onChange={(blocks: Block[]) => {
          setDoc((d) => (d ? { ...d, content: blocks } : d));
          queue({ content: blocks });
        }}
      />

      <div className="doc-foot">
        <button type="button" className="link-danger" onClick={onRemove}>
          Delete page
        </button>
      </div>
    </article>
  );
}
