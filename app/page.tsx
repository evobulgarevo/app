import Link from "next/link";

// The front door of BOFFO_: one row per product, each opening its own app.
const PRODUCTS = [
  {
    n: "01",
    href: "/product-one",
    name: "Work tracker",
    text: "Plan and track the team's work: client requests, initiatives, backlog, sprints, roadmap and docs, with Ask BOFFO to find or change anything.",
    tag: "Product one",
  },
  {
    n: "02",
    href: "/ai-prompt-hackathon",
    name: "AI Prompt Hackathon",
    text: "Timed hackathons where every prompt counts. Join a room, get a random objective, and build it with AI.",
    tag: "Product two",
  },
];

export default function Landing() {
  return (
    <div className="land">
      <header className="land-head">
        <span className="brand">
          BOFFO<span className="brand-cursor">_</span>
        </span>
      </header>
      <main className="land-main">
        <h1 className="land-title">Pick a product</h1>
        <p className="land-sub">Two tools, one place.</p>
        <ul className="land-list">
          {PRODUCTS.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="land-row">
                <span className="land-n">{p.n}</span>
                <span className="land-body">
                  <span className="land-tag">{p.tag}</span>
                  <span className="land-name">{p.name}</span>
                  <span className="land-text">{p.text}</span>
                </span>
                <span className="land-go" aria-hidden="true">
                  Open →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
