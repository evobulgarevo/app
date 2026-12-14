// Hiring hackathons: shared labels and starter challenges per role.

export type Company = {
  id: string;
  name: string;
  plan: "trial" | "team";
  created_at: string;
};
export type Hiring = {
  id: string;
  company_id: string;
  role_title: string;
  role_kind: RoleKind;
  build_kind: string;
  objective: string;
  brief: string | null;
  prompt_limit: number;
  time_limit_seconds: number;
  code: string;
  open: boolean;
  created_at: string;
  mode?: "hiring" | "event";
  title?: string | null;
  tagline?: string | null;
  prizes?: Prize[];
  starts_at?: string | null;
  ends_at?: string | null;
  website?: string | null;
  winners?: string[];
};
export type Prize = { place: string; reward: string };
export type Candidate = {
  hackathon_id: string;
  user_id: string;
  display_name: string;
  status: string;
  started_at: string | null;
  ends_at: string | null;
  done_at: string | null;
  prompts_used: number;
  prompts: string[];
  html: string | null;
  seconds_used: number;
  score: number | null;
  my_score: number | null;
  my_note: string | null;
  reviews: number;
};

export type RoleKind =
  "product" | "developer" | "designer" | "builder" | "other";

export const ROLE_KINDS: {
  id: RoleKind;
  label: string;
  title: string;
  build: string;
  objective: string;
}[] = [
  {
    id: "product",
    label: "Product manager",
    title: "Product Manager",
    build: "landing",
    objective:
      "Create a landing page for a habit-tracking app for busy nurses. Make the problem, the value and the main call to action obvious within five seconds.",
  },
  {
    id: "developer",
    label: "Developer",
    title: "Frontend Developer",
    build: "app",
    objective:
      "Build a working kanban board: add cards, move them between To do, Doing and Done, and show a live count per column.",
  },
  {
    id: "designer",
    label: "Designer",
    title: "Product Designer",
    build: "mockup",
    objective:
      "Design the checkout screen for a coffee subscription. It should feel premium and calm, with a clear order summary and one obvious button.",
  },
  {
    id: "builder",
    label: "AI builder",
    title: "AI Builder",
    build: "app",
    objective:
      "Build a small tool that splits a restaurant bill between friends, with tip, tax and uneven shares, that someone could use at the table.",
  },
  { id: "other", label: "Other", title: "", build: "app", objective: "" },
];

export const ROLE_LABEL: Record<string, string> = Object.fromEntries(
  ROLE_KINDS.map((r) => [r.id, r.label]),
);

export const TRIAL = { challenges: 1, candidates: 5 };
export const TEAM_PRICE = Number(process.env.NEXT_PUBLIC_HX_TEAM_PRICE ?? 49);

export function mins(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}m ${s}s` : `${m} min`;
}

export function eventStatus(
  e: { open: boolean; starts_at: string | null; ends_at: string | null },
  now = Date.now(),
) {
  if (e.starts_at && now < Date.parse(e.starts_at)) return "upcoming" as const;
  if (!e.open || (e.ends_at && now > Date.parse(e.ends_at)))
    return "ended" as const;
  return "live" as const;
}
