"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitRequest } from "@/lib/board";

export default function NewRequestPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [ask, setAsk] = useState("");
  const [impact, setImpact] = useState("");
  // Saved as sections, so the team reads every request the same way.
  const description = [
    ["Problem", problem],
    ["Request", ask],
    ["Impact", impact],
  ]
    .filter(([, v]) => v.trim())
    .map(([h, v]) => `## ${h}\n${v.trim()}`)
    .join("\n\n");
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
    router.push("/product-one/portal");
  }

  return (
    <div className="page page-narrow">
      <Link href="/product-one/portal" className="back">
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
          <span className="label">What is the problem today?</span>
          <textarea rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="What gets in the way, and when does it happen?" />
        </label>
        <label className="field">
          <span className="label">What would you like to change?</span>
          <textarea rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Describe how it should work." />
        </label>
        <label className="field">
          <span className="label">How much does it matter?</span>
          <textarea rows={2} value={impact} onChange={(e) => setImpact(e.target.value)} placeholder="Who it affects, how often, and any deadline." />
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
