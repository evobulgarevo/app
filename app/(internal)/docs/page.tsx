"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Block, Doc, DocMeta, TEMPLATES, Template, block, loadDoc, saveDoc, useDocs } from "@/lib/docs";
import { byKey, useWork } from "@/lib/board";
import BlockEditor from "@/components/BlockEditor";

const ICONS = ["📄", "📋", "🛠️", "🗓️", "⚖️", "💡", "🚀", "🎯", "📈", "🧭", "🧪", "🔒", "🤝", "🗂️", "✍️", "📣", "🐛", "⭐"];

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function setUrl(id: string | null) {
  window.history.replaceState(null, "", id ? `/docs?page=${id}` : "/docs");
}

// Docs: pages and sub-pages, written in a Notion-style block editor.
export default function DocsPage() {
  const docsApi = useDocs();
  const work = useWork();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const booted = useRef(false);

  const { docs } = docsApi;
  const childrenOf = (id: string | null) => docs.filter((d) => d.parent_id === id).sort((a, b) => a.position - b.position);
  const byId = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const initiatives = useMemo(() => work.items.filter((i) => i.type === "initiative").sort(byKey), [work.items]);

  // Open the page from the link, or the first page.
  useEffect(() => {
    if (booted.current || !docsApi.loaded) return;
    booted.current = true;
    const fromUrl = new URLSearchParams(window.location.search).get("page");
    const start = fromUrl && byId.has(fromUrl) ? fromUrl : childrenOf(null)[0]?.id ?? null;
    if (start) select(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docsApi.loaded]);

  function select(id: string) {
    setSelectedId(id);
    setUrl(id);
    // Expand the path down to it.
    const next = new Set(open);
    let p = byId.get(id)?.parent_id ?? null;
    while (p) {
      next.add(p);
      p = byId.get(p)?.parent_id ?? null;
    }
    setOpen(next);
  }

  async function newPage(parentId: string | null) {
    const id = await docsApi.create({ parent_id: parentId });
    if (!id) return;
    if (parentId) setOpen((s) => new Set(s).add(parentId));
    setSelectedId(id);
    setUrl(id);
  }

  async function removePage(d: DocMeta) {
    const kids = docs.filter((x) => x.parent_id === d.id).length;
    const msg = kids ? `Delete “${d.title || "Untitled"}” and the pages inside it?` : `Delete “${d.title || "Untitled"}”?`;
    if (!window.confirm(msg)) return;
    const parent = d.parent_id;
    await docsApi.remove(d.id);
    const fallback = parent ?? docs.find((x) => !x.parent_id && x.id !== d.id)?.id ?? null;
    setSelectedId(fallback);
    setUrl(fallback);
  }

  const q = query.trim().toLowerCase();
  const matches = q ? docs.filter((d) => (d.title || "Untitled").toLowerCase().includes(q)) : [];

  function Tree({ parent, depth }: { parent: string | null; depth: number }) {
    const list = childrenOf(parent);
    if (!list.length) return null;
    return (
      <ul className="doc-tree">
        {list.map((d) => {
          const kids = childrenOf(d.id).length;
          const isOpen = open.has(d.id);
          return (
            <li key={d.id}>
              <div className={`tree-row ${selectedId === d.id ? "active" : ""}`} style={{ paddingLeft: 4 + depth * 14 }}>
                <button
                  type="button"
                  className={`tree-caret ${kids ? "" : "empty"} ${isOpen ? "open" : ""}`}
                  aria-label={isOpen ? "Collapse" : "Expand"}
                  onClick={() =>
                    setOpen((s) => {
                      const n = new Set(s);
                      if (n.has(d.id)) n.delete(d.id);
                      else n.add(d.id);
                      return n;
                    })
                  }
                >
                  ›
                </button>
                <button type="button" className="tree-title" onClick={() => select(d.id)}>
                  <span className="tree-icon">{d.icon || "📄"}</span>
                  <span className="slim-title">{d.title || "Untitled"}</span>
                </button>
                <button type="button" className="tree-add" aria-label={`Add a page inside ${d.title || "Untitled"}`} title="Add a page inside" onClick={() => newPage(d.id)}>
                  +
                </button>
              </div>
              {isOpen && <Tree parent={d.id} depth={depth + 1} />}
            </li>
          );
        })}
      </ul>
    );
  }

  const selected = selectedId ? byId.get(selectedId) : undefined;

  return (
    <div className="ini">
      <aside className="ini-side" aria-label="Pages">
        <div className="ini-side-head">
          <h1>Docs</h1>
        </div>
        <button type="button" className="quick-add new-page" onClick={() => newPage(null)}>
          <span className="quick-plus">+</span>New page
        </button>
        {docs.length > 6 && (
          <input type="search" className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages" aria-label="Search pages" />
        )}
        {q ? (
          <ul className="slim-list">
            {matches.map((d) => (
              <li key={d.id}>
                <button type="button" className={`slim-item ${selectedId === d.id ? "active" : ""}`} onClick={() => select(d.id)}>
                  <span className="tree-icon">{d.icon || "📄"}</span>
                  <span className="slim-title">{d.title || "Untitled"}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="empty slim-empty">No pages match.</li>}
          </ul>
        ) : (
          <Tree parent={null} depth={0} />
        )}
      </aside>

      <section className="ini-main">
        {docsApi.error && <p className="error">{docsApi.error}</p>}
        {docsApi.loaded && !selected && (
          <div className="empty-state">
            <h2>Write it down</h2>
            <p>PRDs, specs, meeting notes, decisions. Pages can hold other pages, and you can link a page to an initiative.</p>
            <button type="button" className="btn btn-primary" onClick={() => newPage(null)}>
              New page
            </button>
          </div>
        )}
        {selected && (
          <DocView
            key={selected.id}
            meta={selected}
            path={(() => {
              const out: DocMeta[] = [];
              let p = selected.parent_id ? byId.get(selected.parent_id) : undefined;
              while (p) {
                out.unshift(p);
                p = p.parent_id ? byId.get(p.parent_id) : undefined;
              }
              return out;
            })()}
            childPages={childrenOf(selected.id)}
            initiatives={initiatives}
            onSelect={select}
            onMeta={(patch) => docsApi.patchMeta(selected.id, patch)}
            onNewChild={() => newPage(selected.id)}
            onRemove={() => removePage(selected)}
          />
        )}
      </section>
    </div>
  );
}

function DocView({
  meta,
  path,
  childPages,
  initiatives,
  onSelect,
  onMeta,
  onNewChild,
  onRemove,
}: {
  meta: DocMeta;
  path: DocMeta[];
  childPages: DocMeta[];
  initiatives: { id: string; key: string; title: string }[];
  onSelect: (id: string) => void;
  onMeta: (patch: Partial<DocMeta>) => void;
  onNewChild: () => void;
  onRemove: () => void;
}) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [title, setTitle] = useState(meta.title);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [iconPicker, setIconPicker] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const pending = useRef<Partial<Pick<Doc, "title" | "icon" | "content" | "initiative_id">>>({});
  const timer = useRef<number | undefined>(undefined);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    loadDoc(meta.id).then((d) => {
      if (!active || !d) return;
      setDoc(d);
      setTitle(d.title);
      if (!d.title && !(d.content?.length)) window.setTimeout(() => titleRef.current?.focus(), 30);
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
      // Put it back and try again shortly.
      pending.current = { ...patch, ...pending.current };
      setStatus("error");
      timer.current = window.setTimeout(flush, 3000);
      return;
    }
    setStatus("saved");
    onMeta({ updated_at: new Date().toISOString() });
  }

  function queue(patch: Partial<Pick<Doc, "title" | "icon" | "content" | "initiative_id">>, delay = 600) {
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
    onMeta({ title: nextTitle, icon: meta.icon || t.icon });
    setDoc((d) => (d ? { ...d, content: blocks, icon: d.icon || t.icon } : d));
    setEditorKey((k) => k + 1);
    queue({ title: nextTitle, icon: meta.icon || t.icon, content: blocks }, 0);
    window.setTimeout(() => {
      const el = titleRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 30);
  }

  if (!doc) return <div className="doc doc-page" aria-busy="true" />;

  const empty = !doc.content?.length || (doc.content.length === 1 && !doc.content[0].text);
  const linked = initiatives.find((i) => i.id === (doc.initiative_id ?? ""));

  return (
    <article className="doc doc-page">
      <div className="doc-top">
        <nav className="doc-path" aria-label="Page path">
          {path.map((p) => (
            <span key={p.id} className="doc-path-item">
              <button type="button" onClick={() => onSelect(p.id)}>
                {p.icon || "📄"} {p.title || "Untitled"}
              </button>
              <span className="crumb-sep">/</span>
            </span>
          ))}
          <span className="doc-path-here">{title || "Untitled"}</span>
        </nav>
        <span className={`save-state ${status}`}>{status === "saving" ? "Saving…" : status === "error" ? "Not saved, retrying" : "Saved"}</span>
      </div>

      <div className="doc-icon-row">
        <button type="button" className={`doc-icon ${meta.icon ? "" : "doc-icon-empty"}`} onClick={() => setIconPicker(!iconPicker)} aria-label="Change icon">
          {meta.icon || "＋ Add icon"}
        </button>
        {iconPicker && (
          <div className="icon-picker" role="menu">
            {ICONS.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  onMeta({ icon: i });
                  queue({ icon: i }, 0);
                  setIconPicker(false);
                }}
              >
                {i}
              </button>
            ))}
            {meta.icon && (
              <button
                type="button"
                className="icon-remove"
                onClick={() => {
                  onMeta({ icon: "" });
                  queue({ icon: "" }, 0);
                  setIconPicker(false);
                }}
              >
                Remove
              </button>
            )}
          </div>
        )}
      </div>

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

      <div className="doc-props">
        <span className="doc-prop">
          <span className="label">Initiative</span>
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
            <option value="">None</option>
            {initiatives.map((i) => (
              <option key={i.id} value={i.id}>
                {i.key} · {i.title}
              </option>
            ))}
          </select>
          {linked && (
            <Link href={`/work?item=${linked.id}`} className="link field-note">
              Open
            </Link>
          )}
        </span>
        <span className="doc-prop subtle">
          Edited {ago(meta.updated_at)}
          {doc.editor ? ` by ${doc.editor.name || doc.editor.email}` : ""}
        </span>
      </div>

      {empty && (
        <div className="templates">
          <span className="label">Start with a template</span>
          <div className="template-grid">
            {TEMPLATES.map((t) => (
              <button key={t.key} type="button" className="template" onClick={() => applyTemplate(t)}>
                <span className="template-icon">{t.icon}</span>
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

      <section className="section child-pages">
        <div className="section-head">
          <h3>Pages inside</h3>
          {childPages.length > 0 && <span className="count">{childPages.length}</span>}
        </div>
        <ul className="list">
          {childPages.map((c) => (
            <li key={c.id}>
              <button type="button" className="row row-link child-page" onClick={() => onSelect(c.id)}>
                <span className="tree-icon">{c.icon || "📄"}</span>
                <span className="row-main">
                  <span className="row-title">{c.title || "Untitled"}</span>
                </span>
                <span className="row-time">{ago(c.updated_at)}</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="quick-add new-page" onClick={onNewChild}>
          <span className="quick-plus">+</span>Add a page inside
        </button>
      </section>

      <div className="doc-foot">
        <button type="button" className="link-danger" onClick={onRemove}>
          Delete page
        </button>
      </div>
    </article>
  );
}
