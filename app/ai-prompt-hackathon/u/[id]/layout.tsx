import type { Metadata } from "next";
import { anonDb, clip } from "@/lib/hackathon/meta";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const db = anonDb();
  if (!db) return {};
  const [{ data: prof }, { data: builds }] = await Promise.all([
    db
      .from("hx_profiles")
      .select("headline, bio")
      .eq("user_id", params.id)
      .maybeSingle(),
    db
      .from("hx_builds")
      .select("display_name, likes, paid")
      .eq("user_id", params.id)
      .eq("hidden", false)
      .limit(200),
  ]);
  const name = builds?.[0]?.display_name ?? "A builder";
  const votes = (builds ?? []).reduce((s, b) => s + (b.likes ?? 0), 0);
  const paid = (builds ?? []).reduce((s, b) => s + (b.paid ?? 0), 0);
  const title = `${name}'s portfolio · BOFFO_`;
  const description = clip(
    prof?.headline ||
      prof?.bio ||
      `${builds?.length ?? 0} builds, ${votes} votes and ${paid} $1 backers on BOFFO_.`,
    200,
  );
  return {
    title,
    description,
    openGraph: { title, description, type: "profile", siteName: "BOFFO_" },
    twitter: { card: "summary", title, description },
  };
}

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
