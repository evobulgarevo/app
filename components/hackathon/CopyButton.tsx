"use client";

import { useState } from "react";

/** Copies text to the clipboard and says so for a moment. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  function copy() {
    navigator.clipboard?.writeText(text).then(() => {
      setDone(true);
      window.setTimeout(() => setDone(false), 1400);
    });
  }
  return (
    <button type="button" className="btn btn-small" onClick={copy}>
      {done ? "Copied" : label}
    </button>
  );
}
