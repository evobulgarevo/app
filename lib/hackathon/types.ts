export type Status = "waiting" | "live" | "voting" | "finished" | "cancelled";
export type Category = "any" | "website" | "app" | "mockup" | "game" | "landing";

export type Hackathon = {
  id: string;
  code: string;
  creator_id: string;
  prompt_limit: number;
  time_limit_seconds: number;
  max_players: number;
  category: Category;
  status: Status;
  objective: string | null;
  objective_kind: string | null;
  started_at: string | null;
  ends_at: string | null;
  voting_ends_at: string | null;
  finished_at: string | null;
  created_at: string;
};

export type Player = {
  hackathon_id: string;
  user_id: string;
  display_name: string;
  joined_at: string;
  prompts_used: number;
  last_output_at: string | null;
  votes: number;
  place: number | null;
  left_at: string | null;
};

export type Prompt = {
  id: string;
  hackathon_id: string;
  user_id: string;
  n: number;
  prompt: string;
  output_html: string | null;
  status: "building" | "done";
  created_at: string;
  completed_at: string | null;
};

export const CATEGORY_LABEL: Record<Category, string> = {
  any: "Surprise me",
  website: "Website",
  app: "Web app",
  mockup: "Mockup",
  game: "Game",
  landing: "Landing page",
};

export const KIND_LABEL: Record<string, string> = {
  website: "Website",
  app: "Web app",
  mockup: "Mockup",
  game: "Game",
  landing: "Landing page",
};

export type Build = {
  id: string;
  hackathon_id: string;
  user_id: string;
  display_name: string;
  objective: string | null;
  objective_kind: string | null;
  prompts: string[];
  html: string;
  practice: boolean;
  place: number | null;
  players: number;
  likes: number;
  hidden: boolean;
  created_at: string;
};
