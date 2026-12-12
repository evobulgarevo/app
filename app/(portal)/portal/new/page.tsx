"use client";

import Link from "next/link";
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
    <div className="page page-narrow">
      <Link href="/portal" className="back">
        ← Your requests
      </Link>
      <header className="page-header">
        <h1>New request</h1>
        <p className="subtle">Tell us what you need. You&rsquo;ll see when it&rsquo;s planned and how it&rsquo;s going.</p>
      </header>

      <form onSubmit={submit} className="form">
        <label className="field">
          <span className="label">What do you need?</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A short summary" required />
        </label>
        <label className="field">
          <span className="label">Details</span>
          <textarea
            rows={6}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What problem does this solve? Who is affected? Any deadline?"
          />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>
            {busy ? "Sending…" : "Send request"}
          </button>
        </div>
      </form>
    </div>
  );
}
