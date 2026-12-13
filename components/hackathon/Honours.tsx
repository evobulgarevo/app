import type { Honour } from "@/lib/hackathon/honours";

export function HonourChip({ h, compact }: { h: Honour; compact?: boolean }) {
  return (
    <span
      className={`hx-honour t-${h.tone} ${compact ? "is-compact" : ""}`}
      title={`${h.label}: ${h.hint}`}
    >
      <i aria-hidden>{h.glyph}</i>
      {!compact && <span>{h.label}</span>}
    </span>
  );
}

export function HonourRow({
  list,
  max = 4,
  compact,
}: {
  list: Honour[];
  max?: number;
  compact?: boolean;
}) {
  if (!list.length) return null;
  return (
    <span className="hx-honours">
      {list.slice(0, max).map((h) => (
        <HonourChip key={h.key} h={h} compact={compact} />
      ))}
    </span>
  );
}

/** The honours and how to earn them, for the leaderboard's legend. */
export const HONOUR_GUIDE: Honour[] = [
  {
    key: "champ",
    label: "Champion",
    glyph: "♛",
    tone: "gold",
    hint: "Finish the season at No. 1",
  },
  {
    key: "winner",
    label: "Winner",
    glyph: "✦",
    tone: "flame",
    hint: "Win a 1v1 or custom game",
  },
  {
    key: "fav",
    label: "Crowd favourite",
    glyph: "▲",
    tone: "violet",
    hint: "Collect 25 votes",
  },
  {
    key: "demand",
    label: "In demand",
    glyph: "✓",
    tone: "green",
    hint: "10 people say they'd use your builds",
  },
  {
    key: "maker",
    label: "Maker",
    glyph: "◆",
    tone: "sky",
    hint: "Publish 5 builds",
  },
];
