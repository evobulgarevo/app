"use client";

import Header from "./Header";
import { Footer } from "./Chrome";
import { useMe } from "@/lib/hackathon/useMe";

/** The side rail, the page and the footer, for pages with no state of their own. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  return (
    <>
      <Header me={me} />
      <main className="hx-page">
        {children}
        <Footer />
      </main>
    </>
  );
}
