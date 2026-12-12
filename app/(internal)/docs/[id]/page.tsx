"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DOC_LABEL, DocKind, byKey, useDocs, useWork } from "@/lib/board";
import { AutoGrow, TitleDialog } from "@/components/ui";

export default function DocEditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const docs = useDocs();
  const work = useWork();
  const doc = docs.docs.find((d) => d.id === params.id);

  const [body, setBody] = useState("");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);

  // Load the body into the editor once per document.
  useEffect(() => {
    if (doc && loadedId !== doc.id) {
      setBody(doc.body);
      setLoadedId(doc.id);
    }
  }, [doc, loadedId]);

  if (!docs.loaded) return <p className="muted-line">Loading…</p>;
  if (!doc) {
    return (
      <>
        <p className="muted-line">This document was not found.</p>
        <Link href="/docs" className="link">
          ← Back to docs
        </Link>
      </>
    );
  }

  const epics = work.items.filter((i) => i.type !== "subtask").sort(byKey);

  async function remove() {
    if (!window.confirm("Delete this document?")) return;
    await docs.remove(doc!.id);
    router.push("/docs");
  }

  return (
    <>
      <nav className="crumb">
        <Link href="/docs" className="link">
          ← Docs
        </Link>
      </nav>

      <div className="title-row">
        <span className="type-tag">{DOC_LABEL[doc.kind]}</span>
        <h2 className="title">{doc.title}</h2>
        <button type="button" className="edit-btn" aria-label="Edit title" title="Edit title" onClick={() => setEditingTitle(true)}>
          ✎
        </button>
      </div>

      <div className="meta">
        <label className="field">
          <span className="field-label">Type</span>
          <select value={doc.kind} onChange={(e) => docs.update(doc.id, { kind: e.target.value as DocKind })}>
            {(["prd", "note", "doc"] as DocKind[]).map((k) => (
              <option key={k} value={k}>
                {DOC_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Linked to</span>
          <select
            value={doc.work_item_id ?? ""}
            onChange={(e) => docs.update(doc.id, { work_item_id: e.target.value || null })}
          >
            <option value="">Not linked</option>
            {epics.map((i) => (
              <option key={i.id} value={i.id}>
                {i.key} {i.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="block">
        <AutoGrow
          value={body}
          placeholder="Start writing. Problem, goals, users, requirements, open questions…"
          label="Document body"
          rows={12}
          onChange={setBody}
          onBlur={() => {
            if (body !== doc.body) docs.update(doc.id, { body });
          }}
        />
      </div>

      <div className="footer-actions">
        <button type="button" className="danger-link" onClick={remove}>
          Delete document
        </button>
      </div>

      {editingTitle && (
        <TitleDialog
          title={doc.title}
          onSave={(t) => docs.update(doc.id, { title: t })}
          onClose={() => setEditingTitle(false)}
        />
      )}
    </>
  );
}
