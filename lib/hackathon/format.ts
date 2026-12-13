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
