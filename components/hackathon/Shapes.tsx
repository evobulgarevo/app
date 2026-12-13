// Angular shapes in the BOFFO_ style: slanted parallelograms, hairlines, one violet accent.

/** The BOFFO_ mark: three stacked parallelograms, the front one violet. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="hx-logo-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <path d="M15 8.5 L29 3 L29 17 L15 22.5 Z" fill="#fff" fillOpacity="0.04" stroke="#fff" strokeOpacity="0.38" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9 12 L23 6.5 L23 20.5 L9 26 Z" fill="#fff" fillOpacity="0.07" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3 15.5 L17 10 L17 24 L3 29.5 Z" fill="#9d8cff" fillOpacity="0.22" stroke="#b3a6ff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** A large cluster of the same slanted planes, with a ticking clock face, for the lobby hero. */
export function HeroShapes({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 420 360" fill="none" aria-hidden>
      <g className="hx-plane hx-plane-3">
        <path d="M200 70 L380 0 L380 190 L200 260 Z" fill="#fff" fillOpacity="0.015" stroke="#fff" strokeOpacity="0.14" />
      </g>
      <g className="hx-plane hx-plane-2">
        <path d="M120 115 L300 45 L300 235 L120 305 Z" fill="#fff" fillOpacity="0.03" stroke="#fff" strokeOpacity="0.32" />
        {/* a few "prompt" lines on the middle plane */}
        <path d="M145 160 L255 117" stroke="#fff" strokeOpacity="0.22" />
        <path d="M145 180 L235 145" stroke="#fff" strokeOpacity="0.16" />
        <path d="M145 200 L265 153" stroke="#fff" strokeOpacity="0.1" />
      </g>
      <g className="hx-plane hx-plane-1">
        <path d="M40 160 L220 90 L220 280 L40 350 Z" fill="#9d8cff" fillOpacity="0.12" stroke="#b3a6ff" strokeOpacity="0.9" />
        <text x="62" y="330" fill="#b3a6ff" fontFamily="var(--hx-pixel), monospace" fontSize="64" transform="skewY(-21.25)">
          3:00
        </text>
      </g>
      {/* hairline guides */}
      <path d="M0 330 L420 166" stroke="#fff" strokeOpacity="0.06" />
      <path d="M10 20 L30 20 M20 10 L20 30" stroke="#fff" strokeOpacity="0.3" />
      <path d="M395 320 L415 320 M405 310 L405 330" stroke="#fff" strokeOpacity="0.3" />
    </svg>
  );
}

/** Glass shapes that say what each game mode is: one plane, two facing planes, a group. */
export function ModeArt({ mode }: { mode: "solo" | "versus" | "room" }) {
  const id = `hx-glass-${mode}`;
  const defs = (
    <defs>
      <linearGradient id={`${id}-v`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#b3a6ff" stopOpacity="0.42" />
        <stop offset="1" stopColor="#9d8cff" stopOpacity="0.06" />
      </linearGradient>
      <linearGradient id={`${id}-w`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
      </linearGradient>
    </defs>
  );
  const v = { fill: `url(#${id}-v)`, stroke: "#b3a6ff", strokeOpacity: 0.9, strokeWidth: 1.2, strokeLinejoin: "round" as const };
  const w = { fill: `url(#${id}-w)`, stroke: "#fff", strokeOpacity: 0.5, strokeWidth: 1.2, strokeLinejoin: "round" as const };

  return (
    <svg className={`hx-mode-art is-${mode}`} viewBox="0 0 240 140" fill="none" aria-hidden>
      {defs}
      {/* floor grid */}
      <path d="M20 122 L220 122" stroke="#fff" strokeOpacity="0.08" />
      <path d="M50 132 L190 132" stroke="#fff" strokeOpacity="0.05" />
      {mode === "solo" && (
        <g className="hx-art-float">
          <path d="M98 44 L150 24 L150 92 L98 112 Z" {...w} strokeOpacity={0.22} transform="translate(14 -6)" />
          <path d="M88 48 L140 28 L140 96 L88 116 Z" {...v} />
          <path d="M98 62 L128 50 M98 72 L122 63 M98 82 L130 70" stroke="#fff" strokeOpacity="0.55" strokeLinecap="round" />
          <path d="M132 76 L132 88" stroke="#fff" strokeWidth="2" className="hx-art-caret" />
        </g>
      )}
      {mode === "versus" && (
        <>
          <g className="hx-art-float">
            <path d="M44 50 L92 32 L92 96 L44 114 Z" {...w} />
            <path d="M54 64 L80 54 M54 74 L76 66" stroke="#fff" strokeOpacity="0.45" strokeLinecap="round" />
          </g>
          <g className="hx-art-float is-late">
            <path d="M148 32 L196 50 L196 114 L148 96 Z" {...v} />
            <path d="M160 54 L184 63 M160 64 L180 72" stroke="#fff" strokeOpacity="0.55" strokeLinecap="round" />
          </g>
          <path d="M112 56 L128 72 L112 88" stroke="#fff" strokeOpacity="0.2" />
          <text x="120" y="77" textAnchor="middle" fill="#fff" fillOpacity="0.85" fontFamily="var(--hx-mono), monospace" fontSize="13" fontWeight="700" letterSpacing="1">
            VS
          </text>
        </>
      )}
      {mode === "room" && (
        <>
          <path d="M120 70 L62 46 M120 70 L178 46 M120 70 L62 104 M120 70 L178 104" stroke="#fff" strokeOpacity="0.14" strokeDasharray="3 4" />
          <g className="hx-art-float">
            <path d="M100 56 L140 42 L140 92 L100 106 Z" {...v} />
          </g>
          <g className="hx-art-float is-late">
            <path d="M42 34 L70 24 L70 58 L42 68 Z" {...w} />
            <path d="M162 34 L190 24 L190 58 L162 68 Z" {...w} />
          </g>
          <g className="hx-art-float">
            <path d="M42 92 L70 82 L70 116 L42 126 Z" {...w} strokeOpacity={0.35} />
            <path d="M162 92 L190 82 L190 116 L162 126 Z" {...w} strokeOpacity={0.35} />
          </g>
          <path d="M206 14 L206 26 M200 20 L212 20" stroke="#b3a6ff" strokeOpacity="0.8" />
        </>
      )}
    </svg>
  );
}
