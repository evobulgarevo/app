// Angular shapes in the BOFFO_ style: slanted parallelograms, hairlines, one violet accent.

/** The BOFFO_ mark: three stacked parallelograms, the front one violet. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="hx-logo-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
    >
      <path
        d="M15 8.5 L29 3 L29 17 L15 22.5 Z"
        fill="#fff"
        fillOpacity="0.04"
        stroke="#fff"
        strokeOpacity="0.38"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M9 12 L23 6.5 L23 20.5 L9 26 Z"
        fill="#fff"
        fillOpacity="0.07"
        stroke="#fff"
        strokeOpacity="0.7"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3 15.5 L17 10 L17 24 L3 29.5 Z"
        fill="#9d8cff"
        fillOpacity="0.22"
        stroke="#b3a6ff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A large cluster of the same slanted planes, with a ticking clock face, for the lobby hero. */
export function HeroShapes({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 420 360" fill="none" aria-hidden>
      <g className="hx-plane hx-plane-3">
        <path
          d="M200 70 L380 0 L380 190 L200 260 Z"
          fill="#fff"
          fillOpacity="0.015"
          stroke="#fff"
          strokeOpacity="0.14"
        />
      </g>
      <g className="hx-plane hx-plane-2">
        <path
          d="M120 115 L300 45 L300 235 L120 305 Z"
          fill="#fff"
          fillOpacity="0.03"
          stroke="#fff"
          strokeOpacity="0.32"
        />
        {/* a few "prompt" lines on the middle plane */}
        <path d="M145 160 L255 117" stroke="#fff" strokeOpacity="0.22" />
        <path d="M145 180 L235 145" stroke="#fff" strokeOpacity="0.16" />
        <path d="M145 200 L265 153" stroke="#fff" strokeOpacity="0.1" />
      </g>
      <g className="hx-plane hx-plane-1">
        <path
          d="M40 160 L220 90 L220 280 L40 350 Z"
          fill="#9d8cff"
          fillOpacity="0.12"
          stroke="#b3a6ff"
          strokeOpacity="0.9"
        />
        <text
          x="62"
          y="330"
          fill="#b3a6ff"
          fontFamily="var(--hx-pixel), monospace"
          fontSize="64"
          transform="skewY(-21.25)"
        >
          3:00
        </text>
      </g>
      {/* hairline guides */}
      <path d="M0 330 L420 166" stroke="#fff" strokeOpacity="0.06" />
      <path d="M10 20 L30 20 M20 10 L20 30" stroke="#fff" strokeOpacity="0.3" />
      <path
        d="M395 320 L415 320 M405 310 L405 330"
        stroke="#fff"
        strokeOpacity="0.3"
      />
    </svg>
  );
}

/**
 * Animated glass pictures of each game mode, in the boffo.ai way: small live UI
 * on slanted glass. Solo: a prompt types and the page builds. 1v1: two builds
 * race against one clock. Room: players join along drawing lines.
 */
export function ModeArt({
  mode,
  live,
}: {
  mode: "solo" | "versus" | "room";
  live?: boolean;
}) {
  const g = `hx-g-${mode}${live ? "-l" : ""}`;
  return (
    <svg
      className={`hx-mode-art is-${mode}${live ? " is-live" : ""}`}
      viewBox="0 0 240 150"
      fill="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={`${g}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`${g}-violet`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b3a6ff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#9d8cff" stopOpacity="0.05" />
        </linearGradient>
        <radialGradient id={`${g}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#9d8cff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#9d8cff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        className="a-glow"
        cx="120"
        cy="80"
        rx="96"
        ry="54"
        fill={`url(#${g}-glow)`}
      />

      {mode === "solo" && (
        <g transform="translate(120 76) skewY(-9) translate(-120 -76)">
          {/* back plane */}
          <rect
            x="74"
            y="14"
            width="112"
            height="104"
            rx="3"
            fill={`url(#${g}-glass)`}
            stroke="#fff"
            strokeOpacity="0.16"
          />
          {/* the build window */}
          <g className="a-float">
            <rect
              x="56"
              y="24"
              width="112"
              height="104"
              rx="3"
              fill={`url(#${g}-violet)`}
              stroke="#b3a6ff"
              strokeOpacity="0.85"
            />
            <path d="M56 36 H168" stroke="#b3a6ff" strokeOpacity="0.4" />
            <circle cx="63" cy="30" r="1.6" fill="#fff" fillOpacity="0.5" />
            <circle cx="69" cy="30" r="1.6" fill="#fff" fillOpacity="0.35" />
            <circle cx="75" cy="30" r="1.6" fill="#fff" fillOpacity="0.2" />
            {/* the page that gets built */}
            <rect
              className="a-build a-b1"
              x="64"
              y="43"
              width="96"
              height="22"
              rx="2"
              fill="#fff"
              fillOpacity="0.16"
            />
            <rect
              className="a-build a-b2"
              x="64"
              y="70"
              width="29"
              height="18"
              rx="2"
              fill="#fff"
              fillOpacity="0.12"
            />
            <rect
              className="a-build a-b3"
              x="97.5"
              y="70"
              width="29"
              height="18"
              rx="2"
              fill="#fff"
              fillOpacity="0.12"
            />
            <rect
              className="a-build a-b4"
              x="131"
              y="70"
              width="29"
              height="18"
              rx="2"
              fill="#fff"
              fillOpacity="0.12"
            />
            {/* the prompt being typed */}
            <rect
              x="64"
              y="96"
              width="96"
              height="24"
              rx="2"
              fill="#08090a"
              fillOpacity="0.6"
              stroke="#fff"
              strokeOpacity="0.22"
            />
            <rect
              className="a-type a-t1"
              x="70"
              y="102"
              width="62"
              height="3"
              rx="1.5"
              fill="#fff"
              fillOpacity="0.75"
            />
            <rect
              className="a-type a-t2"
              x="70"
              y="110"
              width="44"
              height="3"
              rx="1.5"
              fill="#fff"
              fillOpacity="0.5"
            />
            <rect
              className="a-caret"
              x="117"
              y="108.5"
              width="1.6"
              height="6"
              fill="#b3a6ff"
            />
            <rect
              className="a-send"
              x="146"
              y="103"
              width="9"
              height="10"
              rx="1.5"
              fill="#b3a6ff"
            />
          </g>
        </g>
      )}

      {mode === "versus" && (
        <>
          {/* one shared clock */}
          <g className="a-clock">
            <circle
              cx="120"
              cy="22"
              r="11"
              stroke="#fff"
              strokeOpacity="0.15"
              strokeWidth="2"
            />
            <circle
              className="a-sweep"
              cx="120"
              cy="22"
              r="11"
              stroke="#b3a6ff"
              strokeWidth="2"
              strokeLinecap="round"
              pathLength="100"
              transform="rotate(-90 120 22)"
            />
          </g>
          <g transform="translate(64 84) skewY(9) translate(-64 -84)">
            <g className="a-float">
              <rect
                x="22"
                y="44"
                width="84"
                height="80"
                rx="3"
                fill={`url(#${g}-glass)`}
                stroke="#fff"
                strokeOpacity="0.5"
              />
              <path d="M22 54 H106" stroke="#fff" strokeOpacity="0.2" />
              <rect
                className="a-build a-b1"
                x="29"
                y="60"
                width="70"
                height="16"
                rx="2"
                fill="#fff"
                fillOpacity="0.14"
              />
              <rect
                className="a-build a-b3"
                x="29"
                y="80"
                width="33"
                height="14"
                rx="2"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                className="a-build a-b4"
                x="66"
                y="80"
                width="33"
                height="14"
                rx="2"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                x="29"
                y="108"
                width="70"
                height="4"
                rx="2"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                className="a-race a-r1"
                x="29"
                y="108"
                width="70"
                height="4"
                rx="2"
                fill="#fff"
                fillOpacity="0.8"
              />
            </g>
          </g>
          <g transform="translate(176 84) skewY(-9) translate(-176 -84)">
            <g className="a-float is-late">
              <rect
                x="134"
                y="44"
                width="84"
                height="80"
                rx="3"
                fill={`url(#${g}-violet)`}
                stroke="#b3a6ff"
                strokeOpacity="0.85"
              />
              <path d="M134 54 H218" stroke="#b3a6ff" strokeOpacity="0.35" />
              <rect
                className="a-build a-b2"
                x="141"
                y="60"
                width="70"
                height="16"
                rx="2"
                fill="#fff"
                fillOpacity="0.16"
              />
              <rect
                className="a-build a-b3"
                x="141"
                y="80"
                width="70"
                height="14"
                rx="2"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                x="141"
                y="108"
                width="70"
                height="4"
                rx="2"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                className="a-race a-r2"
                x="141"
                y="108"
                width="70"
                height="4"
                rx="2"
                fill="#b3a6ff"
              />
            </g>
          </g>
          <g className="a-vs">
            <rect
              x="106"
              y="72"
              width="28"
              height="20"
              rx="3"
              fill="#08090a"
              stroke="#fff"
              strokeOpacity="0.35"
            />
            <text
              x="120"
              y="86"
              textAnchor="middle"
              fill="#fff"
              fontFamily="var(--hx-mono), monospace"
              fontSize="10"
              fontWeight="700"
              letterSpacing="1"
            >
              VS
            </text>
          </g>
        </>
      )}

      {mode === "room" && (
        <>
          {/* lines drawing out to each seat */}
          {[
            [42, 34],
            [198, 34],
            [30, 100],
            [210, 100],
            [120, 136],
          ].map(([x, y], i) => (
            <path
              key={i}
              className={`a-wire a-w${i + 1}`}
              d={`M120 78 L${x} ${y}`}
              stroke="#b3a6ff"
              strokeOpacity="0.45"
              pathLength="100"
            />
          ))}
          <g transform="translate(120 78) skewY(-9) translate(-120 -78)">
            <g className="a-float">
              <rect
                x="90"
                y="52"
                width="60"
                height="52"
                rx="3"
                fill={`url(#${g}-violet)`}
                stroke="#b3a6ff"
                strokeOpacity="0.9"
              />
              <path d="M90 60 H150" stroke="#b3a6ff" strokeOpacity="0.35" />
              <rect
                className="a-build a-b1"
                x="96"
                y="66"
                width="48"
                height="10"
                rx="1.5"
                fill="#fff"
                fillOpacity="0.16"
              />
              <rect
                className="a-build a-b3"
                x="96"
                y="80"
                width="22"
                height="16"
                rx="1.5"
                fill="#fff"
                fillOpacity="0.1"
              />
              <rect
                className="a-build a-b4"
                x="122"
                y="80"
                width="22"
                height="16"
                rx="1.5"
                fill="#fff"
                fillOpacity="0.1"
              />
            </g>
          </g>
          {[
            [42, 34, "A"],
            [198, 34, "K"],
            [30, 100, "M"],
            [210, 100, "J"],
            [120, 136, "+"],
          ].map(([x, y, l], i) => (
            <g key={i} className={`a-seat a-s${i + 1}`}>
              <rect
                x={Number(x) - 11}
                y={Number(y) - 11}
                width="22"
                height="22"
                rx="4"
                fill="#0f1012"
                stroke={l === "+" ? "#b3a6ff" : "#fff"}
                strokeOpacity={l === "+" ? 0.9 : 0.4}
                strokeDasharray={l === "+" ? "3 3" : undefined}
              />
              <text
                x={x}
                y={Number(y) + 4}
                textAnchor="middle"
                fill={l === "+" ? "#b3a6ff" : "#fff"}
                fillOpacity="0.85"
                fontFamily="var(--hx-mono), monospace"
                fontSize="10"
                fontWeight="700"
              >
                {l}
              </text>
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

const TROPHY_TONES: Record<1 | 2 | 3, [string, string, string]> = {
  1: ["#fff1b8", "#f5c04a", "#a86a12"],
  2: ["#ffffff", "#c9cfda", "#7d8594"],
  3: ["#ffd9b8", "#d68f57", "#87492a"],
};

/** A trophy cup in a laurel wreath: gold, silver or bronze. */
export function Trophy({
  tier,
  size = 64,
}: {
  tier: 1 | 2 | 3;
  size?: number;
}) {
  const [light, mid, dark] = TROPHY_TONES[tier];
  const g = `hx-trophy-${tier}`;
  const leaves = [0, 1, 2, 3, 4];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`hx-trophy t${tier}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.5" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`${g}-glow`} cx="0.5" cy="0.45" r="0.5">
          <stop offset="0" stopColor={mid} stopOpacity="0.35" />
          <stop offset="1" stopColor={mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="30" r="30" fill={`url(#${g}-glow)`} />
      {/* laurel wreath */}
      <g fill={mid} opacity="0.75">
        {leaves.map((i) => (
          <ellipse
            key={`l${i}`}
            cx="0"
            cy="0"
            rx="2.2"
            ry="4.6"
            transform={`translate(${13 - i * 0.4 + (i > 2 ? 1 : 0)} ${44 - i * 6.2}) rotate(${-38 + i * 9})`}
          />
        ))}
        {leaves.map((i) => (
          <ellipse
            key={`r${i}`}
            cx="0"
            cy="0"
            rx="2.2"
            ry="4.6"
            transform={`translate(${51 + i * 0.4 - (i > 2 ? 1 : 0)} ${44 - i * 6.2}) rotate(${38 - i * 9})`}
          />
        ))}
      </g>
      {/* cup */}
      <path d="M22 11h20v11a10 10 0 0 1-20 0z" fill={`url(#${g})`} />
      <path
        d="M22.5 14.5H17a5.5 5.5 0 0 0 6.5 8M41.5 14.5H47a5.5 5.5 0 0 1-6.5 8"
        fill="none"
        stroke={mid}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M29.5 31.5h5v6h-5z" fill={dark} />
      <path d="M24 44.5h16l-2.4-7h-11.2z" fill={`url(#${g})`} />
      <rect x="21" y="44.5" width="22" height="4.5" rx="1.2" fill={dark} />
      <path
        d="M25.5 14v7.5a7 7 0 0 0 2.6 5.4"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <text
        x="32"
        y="24.5"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="700"
        fontFamily="var(--sans)"
        fill={dark}
      >
        {tier}
      </text>
      {tier === 1 && (
        <g fill="#fff" className="hx-trophy-spark">
          <path d="M51 7l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" />
          <path d="M11 12l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
          <path d="M55 29l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" />
        </g>
      )}
    </svg>
  );
}

/** A small cup for rows and badges. */
export function Cup({ size = 14 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className="hx-cup"
      aria-hidden
    >
      <path d="M7 3.5h10v5a5 5 0 0 1-10 0z" fill="currentColor" />
      <path
        d="M7 5H4.5a3 3 0 0 0 3.2 4M17 5h2.5a3 3 0 0 1-3.2 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M10.5 13.5h3V17h-3zM8 21h8l-1-4H9z" fill="currentColor" />
    </svg>
  );
}
