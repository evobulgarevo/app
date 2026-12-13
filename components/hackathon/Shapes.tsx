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
