import type { Metadata } from "next";
import { anonDb, clip } from "@/lib/hackathon/meta";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const db = anonDb();
  if (!db) return {};
  const { data } = await db
    .from("hx_builds")
    .select("objective, tagline, display_name, likes, paid, hidden")
    .eq("id", params.id)
    .maybeSingle();
  if (!data || data.hidden) return { title: "Build · BOFFO_" };
  const title = clip(data.objective ?? "A build", 70);
  const description = clip(
    data.tagline ||
      `Built by ${data.display_name} on BOFFO_. ${data.likes} votes, ${data.paid ?? 0} people paid $1 for it.`,
    200,
  );
  return {
    title: `${title} · by ${data.display_name} · BOFFO_`,
    description,
    openGraph: { title, description, type: "website", siteName: "BOFFO_" },
    twitter: { card: "summary", title, description },
  };
}

export default function BuildLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
