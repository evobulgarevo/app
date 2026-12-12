import type { Metadata } from "next";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/ThemeSwitch";

// Pages read the signed-in user at runtime, so nothing is prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "BOFFO_",
  description: "BOFFO_",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
