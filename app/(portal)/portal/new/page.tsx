"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitRequest } from "@/lib/board";

export default function NewRequestPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError("");
    const { error: err } = await submitRequest(title.trim(), description.trim());
    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    router.push("/portal");
  }

  return (
    <>
      <h1 className="page-title">New request</h1>
      <p className="muted-line">Tell us what you need. You will see its progress on your requests page.</p>

      <form onSubmit={submit} className="portal-form">
        <label className="field">
          <span className="field-label">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="A short summary"
            required
          />
        </label>
        <label className="field">
          <span className="field-label">Details</span>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What problem does this solve? Who is affected?"
          />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="submit" className="primary" disabled={busy || !title.trim()}>
            {busy ? "Submitting…" : "Submit request"}
          </button>
        </div>
      </form>
    </>
  );
}
