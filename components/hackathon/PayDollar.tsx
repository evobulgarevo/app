"use client";

import { useEffect, useRef, useState } from "react";
import { BASE } from "@/lib/hackathon/base";
import { accessToken } from "@/lib/hackathon/useMe";

const PK = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

// The big, slightly slanted green $1.
export function DollarFigure({ size = "md" }: { size?: "md" | "lg" | "xl" }) {
  return (
    <span className={`hx-dollar hx-dollar-${size}`} aria-hidden>
      <span className="hx-dollar-face">$1</span>
    </span>
  );
}

function cardNumber(v: string) {
  return v
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();
}
function expiry(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
}

// "Would you pay for this?": one click opens the payment form. With Stripe's
// publishable key set, that is Stripe's own embedded form (a real $1). Without
// it, a preview form shows; nothing typed into it is ever sent anywhere.
export default function PayDollar(props: {
  buildId: string;
  builder: string;
  paid: number;
  mine: boolean;
  variant?: "band" | "inline";
}) {
  const { buildId, builder, paid, mine, variant = "inline" } = props;
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"form" | "stripe" | "loading">("form");
  const [note, setNote] = useState("");
  const [f, setF] = useState({
    email: "",
    card: "",
    exp: "",
    cvc: "",
    name: "",
  });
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
    setStage("form");
    setNote("");
  }

  function openForm() {
    setOpen(true);
    if (PK) startStripe();
  }

  async function session(embedded: boolean) {
    const token = await accessToken();
    const res = await fetch(`${BASE}/api/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ build_id: buildId, embedded }),
    });
    const out = (await res.json().catch(() => ({}))) as {
      url?: string;
      client_secret?: string;
      error?: string;
    };
    return { ok: res.ok, ...out };
  }

  async function startStripe() {
    setStage("loading");
    const out = await session(true);
    if (!out.ok || !out.client_secret) {
      setStage("form");
      return;
    }
    try {
      const { loadStripe } = await import("@stripe/stripe-js");
      const stripe = await loadStripe(PK);
      if (!stripe) throw new Error("Stripe did not load.");
      const secret = out.client_secret;
      const ec = await stripe.initEmbeddedCheckout({
        fetchClientSecret: async () => secret,
      });
      setStage("stripe");
      requestAnimationFrame(() => mount.current && ec.mount(mount.current));
      checkout.current = ec;
    } catch {
      setStage("form");
    }
  }

  // The preview form: card details stay in this browser tab, never sent.
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNote("");
    setStage("loading");
    const out = await session(false);
    if (out.url) {
      window.location.href = out.url;
      return;
    }
    setStage("form");
    setNote(
      "Payments aren't switched on yet, so nothing was charged. Card details never leave this page.",
    );
  }

  const count =
    paid === 0
      ? "Be the first to back it with $1."
      : `${paid} ${paid === 1 ? "person has" : "people have"} paid $1`;

  return (
    <>
      <div className={`hx-paybox ${variant === "band" ? "is-band" : ""}`}>
        <DollarFigure size={variant === "band" ? "xl" : "md"} />
        <div className="hx-paybox-text">
          {variant === "band" && <h2>Would you pay for this?</h2>}
          <button type="button" className="hx-paybtn" onClick={openForm}>
            {variant === "band"
              ? "Pay $1 to back it"
              : "Would you pay for this?"}
            <span aria-hidden>→</span>
          </button>
          {variant === "band" ? (
            <span className="muted small">{count}</span>
          ) : paid > 0 ? (
            <span className="hx-paybox-count">
              <b>{paid}</b> {paid === 1 ? "backer" : "backers"}
            </span>
          ) : null}
        </div>
      </div>

      {open && (
        <div className="hx-paymodal-back" onClick={close}>
          <div
            className={`hx-paymodal ${stage === "stripe" ? "is-form" : ""}`}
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
            {stage === "stripe" ? (
              <div className="hx-paymodal-form" ref={mount} />
            ) : (
              <form className="hx-payform" onSubmit={submit}>
                <div className="hx-payform-head">
                  <DollarFigure />
                  <div>
                    <strong>Back {builder}&apos;s build</strong>
                    <span className="muted small">
                      A one-time $1 that shows there&apos;s real demand.
                    </span>
                  </div>
                </div>
                <div className="hx-payform-total">
                  <span>Total</span>
                  <strong>$1.00</strong>
                </div>
                <label className="hx-payfield">
                  <span>Email</span>
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={f.email}
                    onChange={(e) => setF({ ...f, email: e.target.value })}
                    placeholder="you@example.com"
                  />
                </label>
                <div className="hx-payfield">
                  <span>Card information</span>
                  <div className="hx-paycard">
                    <input
                      inputMode="numeric"
                      autoComplete="cc-number"
                      required
                      aria-label="Card number"
                      value={f.card}
                      onChange={(e) =>
                        setF({ ...f, card: cardNumber(e.target.value) })
                      }
                      placeholder="1234 1234 1234 1234"
                    />
                    <div>
                      <input
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        required
                        aria-label="Expiry"
                        value={f.exp}
                        onChange={(e) =>
                          setF({ ...f, exp: expiry(e.target.value) })
                        }
                        placeholder="MM / YY"
                      />
                      <input
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        required
                        aria-label="CVC"
                        value={f.cvc}
                        onChange={(e) =>
                          setF({
                            ...f,
                            cvc: e.target.value.replace(/\D/g, "").slice(0, 4),
                          })
                        }
                        placeholder="CVC"
                      />
                    </div>
                  </div>
                </div>
                <label className="hx-payfield">
                  <span>Name on card</span>
                  <input
                    autoComplete="cc-name"
                    required
                    value={f.name}
                    onChange={(e) => setF({ ...f, name: e.target.value })}
                    placeholder="Full name"
                  />
                </label>
                {note && <p className="hx-paynote">{note}</p>}
                <button
                  type="submit"
                  className="hx-paybtn hx-paybtn-lg"
                  disabled={stage === "loading"}
                >
                  {stage === "loading" ? "Working…" : "Pay $1.00"}
                </button>
                <span className="hx-paymodal-secure">
                  🔒 Payments by Stripe · one-time, no subscription
                </span>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
