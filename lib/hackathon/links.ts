import { BASE } from "./base";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILLER = new Set(["a", "an", "the", "for", "of", "with", "and", "to", "that", "in", "on", "your", "its", "at", "by", "where", "you", "which", "who", "that", "lets", "is", "it"]);

/** A few readable words from the objective: "Create a landing page for cat earmuffs." -> "landing-page-cat-earmuffs". */
export function objectiveSlug(objective: string | null): string {
  if (!objective) return "";
  const first = objective.split(/twist:|[.!?]/i)[0].toLowerCase();
  const words = first
    .replace(/^\s*(build|create|design|make|mock up|prototype)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !FILLER.has(w));
  return words.slice(0, 5).join("-");
}

/** The link to a room: /ai-prompt-hackathon/h/landing-page-cat-earmuffs-4337de, or /h/4337de before the objective exists. */
export function roomPath(h: { code: string; objective: string | null }): string {
  const code = h.code.toLowerCase();
  const slug = objectiveSlug(h.objective);
  return `${BASE}/h/${slug ? `${slug}-${code}` : code}`;
}

/** What a room link points at: an old-style id, or a room code (the last part of the link). */
export function parseRoomRef(ref: string): { id: string } | { code: string } {
  const s = decodeURIComponent(ref).trim();
  if (UUID.test(s)) return { id: s };
  return { code: s.split("-").pop()!.toUpperCase() };
}
