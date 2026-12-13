import { redirect } from "next/navigation";
import { BASE } from "@/lib/hackathon/base";

// The builds feed is now the hackathon's home page; old links land there.
export default function FeedRedirect({ searchParams }: { searchParams: { tab?: string } }) {
  const t = searchParams.tab;
  redirect(t === "top" || t === "new" || t === "mine" ? `${BASE}?tab=${t}` : BASE);
}
