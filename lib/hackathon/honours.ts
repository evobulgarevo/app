import type { Leader } from "./types";

// Badges earned from a player's record, shown on the leaderboard and profiles.
export type Honour = {
  key: string;
  label: string;
  glyph: string;
  tone: "gold" | "silver" | "bronze" | "violet" | "green" | "flame" | "sky";
  hint: string;
};

export type Record = {
  rank?: number | null;
  votes: number;
  builds: number;
  wins: number;
  interest: number;
};

export function honoursFor(r: Record): Honour[] {
  const out: Honour[] = [];
  if (r.rank === 1)
    out.push({
      key: "champ",
      label: "Champion",
      glyph: "♛",
      tone: "gold",
      hint: "No. 1 on the leaderboard",
    });
  else if (r.rank === 2)
    out.push({
      key: "silver",
      label: "Runner-up",
      glyph: "♛",
      tone: "silver",
      hint: "No. 2 on the leaderboard",
    });
  else if (r.rank === 3)
    out.push({
      key: "bronze",
      label: "Podium",
      glyph: "♛",
      tone: "bronze",
      hint: "No. 3 on the leaderboard",
    });
  if (r.wins >= 5)
    out.push({
      key: "streak",
      label: "Unstoppable",
      glyph: "✦",
      tone: "flame",
      hint: "Won 5 or more games",
    });
  else if (r.wins >= 1)
    out.push({
      key: "winner",
      label: r.wins === 1 ? "Winner" : `${r.wins}× winner`,
      glyph: "✦",
      tone: "flame",
      hint: "Won a 1v1 or custom game",
    });
  if (r.votes >= 100)
    out.push({
      key: "legend",
      label: "Crowd legend",
      glyph: "▲",
      tone: "violet",
      hint: "100+ votes",
    });
  else if (r.votes >= 25)
    out.push({
      key: "fav",
      label: "Crowd favourite",
      glyph: "▲",
      tone: "violet",
      hint: "25+ votes",
    });
  else if (r.votes >= 5)
    out.push({
      key: "liked",
      label: "Rising",
      glyph: "▲",
      tone: "violet",
      hint: "5+ votes",
    });
  if (r.interest >= 10)
    out.push({
      key: "demand",
      label: "In demand",
      glyph: "✓",
      tone: "green",
      hint: "10+ people would use their builds",
    });
  if (r.builds >= 20)
    out.push({
      key: "prolific",
      label: "Prolific",
      glyph: "◆",
      tone: "sky",
      hint: "20+ builds",
    });
  else if (r.builds >= 5)
    out.push({
      key: "maker",
      label: "Maker",
      glyph: "◆",
      tone: "sky",
      hint: "5+ builds",
    });
  return out;
}

// Sample players so the leaderboard never looks empty. They are not real
// accounts: their rows are not links. Set SHOW_SAMPLE_PLAYERS to false to drop them.
export const SHOW_SAMPLE_PLAYERS = true;

type Sample = Omit<Leader, "rank" | "user_id"> & {
  user_id: string;
  sample: true;
};

export const SAMPLE_PLAYERS: Sample[] = [
  {
    user_id: "sample-mara",
    display_name: "Mara Okafor",
    votes: 184,
    builds: 31,
    wins: 9,
    interest: 46,
    sample: true,
  },
  {
    user_id: "sample-jun",
    display_name: "Jun Takeda",
    votes: 152,
    builds: 24,
    wins: 7,
    interest: 38,
    sample: true,
  },
  {
    user_id: "sample-lena",
    display_name: "Lena Brandt",
    votes: 129,
    builds: 27,
    wins: 6,
    interest: 22,
    sample: true,
  },
  {
    user_id: "sample-diego",
    display_name: "Diego Ruiz",
    votes: 97,
    builds: 18,
    wins: 4,
    interest: 19,
    sample: true,
  },
  {
    user_id: "sample-aisha",
    display_name: "Aisha Rahman",
    votes: 81,
    builds: 15,
    wins: 3,
    interest: 27,
    sample: true,
  },
  {
    user_id: "sample-theo",
    display_name: "Theo Marchetti",
    votes: 64,
    builds: 22,
    wins: 2,
    interest: 9,
    sample: true,
  },
  {
    user_id: "sample-priya",
    display_name: "Priya Nair",
    votes: 58,
    builds: 12,
    wins: 3,
    interest: 14,
    sample: true,
  },
  {
    user_id: "sample-sam",
    display_name: "Sam Kowalski",
    votes: 43,
    builds: 9,
    wins: 1,
    interest: 6,
    sample: true,
  },
  {
    user_id: "sample-noor",
    display_name: "Noor Haddad",
    votes: 37,
    builds: 11,
    wins: 1,
    interest: 12,
    sample: true,
  },
  {
    user_id: "sample-felix",
    display_name: "Felix Lindqvist",
    votes: 29,
    builds: 8,
    wins: 0,
    interest: 4,
    sample: true,
  },
  {
    user_id: "sample-ivy",
    display_name: "Ivy Chen",
    votes: 21,
    builds: 6,
    wins: 1,
    interest: 3,
    sample: true,
  },
  {
    user_id: "sample-omar",
    display_name: "Omar Selim",
    votes: 14,
    builds: 5,
    wins: 0,
    interest: 2,
    sample: true,
  },
  {
    user_id: "sample-zoe",
    display_name: "Zoe Hartmann",
    votes: 9,
    builds: 4,
    wins: 0,
    interest: 1,
    sample: true,
  },
  {
    user_id: "sample-ravi",
    display_name: "Ravi Menon",
    votes: 5,
    builds: 3,
    wins: 0,
    interest: 0,
    sample: true,
  },
];

export type BoardRow = Leader & { sample?: boolean };

/** Real players and sample players, ranked together by votes, then wins, then builds. */
export function withSamples(real: Leader[]): BoardRow[] {
  const all: BoardRow[] = [
    ...real,
    ...(SHOW_SAMPLE_PLAYERS ? SAMPLE_PLAYERS : []),
  ].map((r) => ({ ...r, rank: 0 }));
  all.sort(
    (a, b) => b.votes - a.votes || b.wins - a.wins || b.builds - a.builds,
  );
  let rank = 0;
  all.forEach((r, i) => {
    const prev = all[i - 1];
    if (
      !prev ||
      prev.votes !== r.votes ||
      prev.wins !== r.wins ||
      prev.builds !== r.builds
    )
      rank = i + 1;
    r.rank = rank;
  });
  return all;
}
