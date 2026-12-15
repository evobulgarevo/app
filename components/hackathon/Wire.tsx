// Glassy stacked planes seen in perspective: thin edges, faint fills, one
// accent plane. Decoration only, the same language as boffo.ai.
export default function Wire(props: {
  planes?: number;
  hot?: number;
  className?: string;
}) {
  const n = props.planes ?? 4;
  const hot = props.hot ?? n - 1;
  return (
    <div className={`hx-wire ${props.className ?? ""}`} aria-hidden>
      <div className="hx-wire-scene">
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            className={`hx-wire-plane ${i === hot ? "is-hot" : ""}`}
            style={{ "--i": i, "--n": n } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
