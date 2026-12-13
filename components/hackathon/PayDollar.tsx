"use client";

import { useEffect, useRef, useState } from "react";
import { BASE } from "@/lib/hackathon/base";
import { accessToken } from "@/lib/hackathon/useMe";

const PK = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

// The big, slightly slanted green $1.
export function DollarFigure({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`hx-dollar hx-dollar-${size}`} aria-hidden>
      <span className="hx-dollar-face" data-text="$1">
        $1
      </span>
    </span>
  );
}

// "Would you pay for this?": a real $1 payment through Stripe that tells the
// builder there is demand. The form opens in a dialog on the page (Stripe's
// embedded Checkout) or, without a publishable key, on Stripe's own page.
export default function PayDollar(props: {
  buildId: string;
  builder: string;
  paid: number;
  mine: boolean;
}) {
  const { buildId, builder, paid, mine } = props;
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"intro" | "form" | "loading">("intro");
  const [error, setError] = useState("");
  const mount = useRef<HTMLDivElement>(null);
  const checkout = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  function close() {
    checkout.current?.destroy();
    checkout.current = null;
    setOpen(false);
    setStage("intro");
    setError("");
  }

  async function start() {
    setError("");
    setStage("loading");
    const token = await accessToken();
    const res = await fetch(`${BASE}/api/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ build_id: buildId, embedded: Boolean(PK) }),
    });
    const out = (await res.json().catch(() => ({}))) as {
      url?: string;
      client_secret?: string;
      error?: string;
    };
    if (!res.ok) {
      setStage("intro");
      return setError(out.error ?? "Could not start the payment.");
    }
    if (out.url) {
      window.location.href = out.url;
      return;
    }
    if (out.client_secret && PK) {
      try {
        const { loadStripe } = await import("@stripe/stripe-js");
        const stripe = await loadStripe(PK);
        if (!stripe) throw new Error("Stripe did not load.");
        const secret = out.client_secret;
        const ec = await stripe.initEmbeddedCheckout({
          fetchClientSecret: async () => secret,
        });
        setStage("form");
        // wait a frame so the mount point is in the DOM
        requestAnimationFrame(() => {
          if (mount.current) ec.mount(mount.current);
        });
        checkout.current = ec;
      } catch (e) {
        setStage("intro");
        setError(
          e instanceof Error ? e.message : "Could not open the payment form.",
        );
      }
    }
  }

  return (
    <>
      <div className="hx-paybox">
        <DollarFigure />
        <div className="hx-paybox-text">
          {mine ? (
            <strong>Is there demand?</strong>
          ) : (
            <button
              type="button"
              className="hx-paybtn"
              onClick={() => setOpen(true)}
            >
              Would you pay for this?
              <span aria-hidden>→</span>
            </button>
          )}
          <span className="muted small">
            {paid === 0
              ? mine
                ? "Nobody has paid yet. Share the link."
                : "Be the first to back it with $1."
              : `${paid} ${paid === 1 ? "person has" : "people have"} paid $1`}
          </span>
        </div>
      </div>

      {open && (
        <div className="hx-paymodal-back" onClick={close}>
          <div
            className={`hx-paymodal ${stage === "form" ? "is-form" : ""}`}
            role="dialog"
            aria-modal
            aria-label="Pay $1 for this build"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="hx-paymodal-x"
              onClick={close}
              aria-label="Close"
            >
              ✕
            </button>
            {stage !== "form" ? (
              <div className="hx-paymodal-intro">
                <DollarFigure size="lg" />
                <h2>Would you pay for this?</h2>
                <p className="muted">
                  Pay $1 to show {builder} there is real demand for this build.
                  It&apos;s the clearest signal a builder can get, and it shows
                  on their build and profile.
                </p>
                <ul className="hx-paymodal-points">
                  <li>A real one-time $1 payment, no subscription</li>
                  <li>Card details go to Stripe, never to this site</li>
                </ul>
                {error && <p className="hx-err">{error}</p>}
                <button
                  type="button"
                  className="hx-paybtn hx-paybtn-lg"
                  disabled={stage === "loading"}
                  onClick={start}
                >
                  {stage === "loading"
                    ? "Opening the payment form…"
                    : "Continue to pay $1"}
                  <span aria-hidden>→</span>
                </button>
                <span className="hx-paymodal-secure">
                  🔒 Secure payment by Stripe
                </span>
              </div>
            ) : (
              <div className="hx-paymodal-form" ref={mount} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
