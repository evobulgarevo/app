import type { Metadata } from "next";
import { anonDb, clip } from "@/lib/hackathon/meta";

export async function generateMetadata({
  params,
}: {
  params: { code: string };
}): Promise<Metadata> {
  const db = anonDb();
  if (!db) return {};
  const { data } = await db.rpc("hx_event_public", { p_code: params.code });
  const ev = (
    data as { title: string; tagline: string | null; company: string }[] | null
  )?.[0];
  if (!ev) return { title: "Hackathon · BOFFO_" };
  const title = `${ev.title} · ${ev.company}`;
  const description = clip(
    ev.tagline ??
      `A hackathon by ${ev.company} on BOFFO_. Enter with one link.`,
    200,
  );
  return {
    title: `${title} · BOFFO_`,
    description,
    openGraph: { title, description, type: "website", siteName: "BOFFO_" },
    twitter: { card: "summary", title, description },
  };
}

export default function EventLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
