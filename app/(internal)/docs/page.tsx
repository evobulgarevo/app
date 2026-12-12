"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DOC_LABEL, DocKind, useDocs, useWork } from "@/lib/board";

const KINDS: DocKind[] = ["prd", "note", "doc"];

export default function DocsPage() {
  const docs = useDocs();
  const work = useWork();
  const router = useRouter();
  const [kind, setKind] = useState<DocKind | "all">("all");
  const [query, setQuery] = useState("");

  const byId = useMemo(() => new Map(work.items.map((i) => [i.id, i])), [work.items]);

  const rows = docs.docs.filter(
    (d) =>
      (kind === "all" || d.kind === kind) &&
      (!query.trim() || d.title.toLowerCase().includes(query.trim().toLowerCase()))
  );

  async function create(k: DocKind) {
    const id = await docs.create(k, `Untitled ${DOC_LABEL[k]}`);
    if (id) router.push(`/docs/${id}`);
  }

  return (
    <>
      <h1 className="page-title">Docs</h1>
      <p className="board-meta">PRDs, notes, and documents. Link them to an epic or issue to find them from there.</p>

      <div className="board-bar">
        <div className="segmented">
          {(["all", ...KINDS] as const).map((k) => (
            <button key={k} type="button" className={kind === k ? "seg active" : "seg"} onClick={() => setKind(k)}>
              {k === "all" ? "All" : DOC_LABEL[k] + "s"}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search docs"
          aria-label="Search docs"
        />
        <div className="doc-actions">
          {KINDS.map((k) => (
            <button key={k} type="button" className="link" onClick={() => create(k)}>
              + {DOC_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {docs.error && <p className="error">{docs.error}</p>}
      {docs.loaded && rows.length === 0 && <p className="muted-line">No documents yet.</p>}

      <ul className="list-plain">
        {rows.map((d) => {
          const linked = d.work_item_id ? byId.get(d.work_item_id) : undefined;
          return (
            <li key={d.id}>
              <Link href={`/docs/${d.id}`} className="child-row">
                <span className="type-tag">{DOC_LABEL[d.kind]}</span>
                <span className="row-title">{d.title}</span>
                <span className="row-meta">{linked ? `${linked.key}` : "No link"}</span>
                <span className="row-meta">{new Date(d.updated_at).toLocaleDateString()}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
