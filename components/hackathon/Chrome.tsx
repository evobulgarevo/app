import Link from "next/link";
import { BASE } from "@/lib/hackathon/base";
import { LogoMark } from "./Shapes";

/** A browser-style frame: traffic dots, an address, an optional status on the right. */
export function Window(props: {
  url: string;
  status?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`hx-window ${props.className ?? ""}`}>
      <div className="hx-window-bar">
        <span className="hx-window-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="hx-window-url">{props.url}</span>
        {props.status && (
          <span className="hx-window-status">{props.status}</span>
        )}
      </div>
      <div className="hx-window-body">{props.children}</div>
    </div>
  );
}

/** A numbered section label with a hairline rule, then the title and an optional action. */
export function SectionHead(props: {
  index: string;
  label: string;
  title?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="hx-shead">
      <div className="hx-shead-label">
        <span>{props.index}</span>
        <span>{props.label}</span>
        <i aria-hidden />
      </div>
      {(props.title || props.action) && (
        <div className="hx-shead-row">
          {props.title && <h2>{props.title}</h2>}
          {props.action}
        </div>
      )}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="hx-footer">
      <div className="hx-footer-brand">
        <LogoMark size={20} />
        <span className="brand-word">BOFFO_</span>
        <span className="muted">Prompt Hackathon</span>
      </div>
      <nav className="hx-footer-links" aria-label="Footer">
        <Link href={BASE}>Play</Link>
        <Link href={`${BASE}/builds`}>Builds</Link>
        <Link href={`${BASE}/leaderboard`}>Leaderboard</Link>
        <Link href={`${BASE}/academy`}>Academy</Link>
        <Link href={`${BASE}/prompts`}>Prompts</Link>
        <a href="https://boffo.ai">boffo.ai</a>
      </nav>
      <span className="hx-footer-note">
        3 minutes · a few prompts · one build
      </span>
    </footer>
  );
}
