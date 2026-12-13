export function minutesLabel(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${m} min`;
}

export function promptsLabel(n: number): string {
  return n === 1 ? "1 prompt" : `${n} prompts`;
}

export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Chess-style names for the pace of a hackathon.
export function paceName(prompts: number): string {
  if (prompts <= 1) return "Bullet";
  if (prompts <= 3) return "Blitz";
  if (prompts <= 5) return "Rapid";
  return "Classic";
}

export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong.";
}

/** "just now", "5m", "3h", "2d", or a date, for activity and comments. */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** 1200 → "1.2K". */
export function count(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}
