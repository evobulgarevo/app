import { redirect } from "next/navigation";
import { BASE } from "@/lib/hackathon/base";

// Old links: the feed now lives at /builds.
export default function FeedRedirect({ searchParams }: { searchParams: { tab?: string } }) {
  const t = searchParams.tab;
  redirect(t === "top" || t === "new" || t === "mine" ? `${BASE}/builds?tab=${t}` : `${BASE}/builds`);
}
