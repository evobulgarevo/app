"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "boffo-theme";

// Runs before the page paints (see app/layout.tsx), so a saved dark theme never flashes light.
export const THEME_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  window.setTimeout(() => root.classList.remove("theme-switching"), 250);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}

// Light is the default; dark is remembered on this device once chosen.
export default function ThemeSwitch({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  function choose(t: Theme) {
    setTheme(t);
    apply(t);
  }

  return (
    <div className={`theme-switch ${className}`} role="group" aria-label="Theme">
      <button type="button" aria-pressed={theme === "light"} onClick={() => choose("light")}>
        Light
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => choose("dark")}>
        Dark
      </button>
    </div>
  );
}
