import { NOT_SET_UP, VALIDATE_CENTS, currentUser, getStripe, json, serviceDb } from "@/lib/hackathon/server";

// "Would you pay for this?": a real $1 Stripe Checkout payment for a build,
// recorded once Stripe confirms it. Signing in is optional; signed-in payers
// are shown to the builder by name.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  const db = serviceDb();
  if (!stripe || !db) return json({ error: NOT_SET_UP }, 503);

  const body = (await req.json().catch(() => ({}))) as { build_id?: string; embedded?: boolean };
  const buildId = String(body.build_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(buildId)) return json({ error: "That build is not valid." }, 400);

  const { data: build } = await db
    .from("hx_builds")
    .select("id, objective, hidden, user_id")
    .eq("id", buildId)
    .maybeSingle();
  if (!build || build.hidden) return json({ error: "That build is not in the feed." }, 404);

  const user = await currentUser(req);
  const origin = new URL(req.url).origin;
  const page = `${origin}/ai-prompt-hackathon/b/${buildId}`;
  const title = (build.objective ?? "a build").slice(0, 120);

  const common = {
    mode: "payment" as const,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: VALIDATE_CENTS,
          product_data: {
            name: "I'd pay $1 for this",
            description: `Validates demand for: ${title}`,
          },
        },
      },
    ],
    customer_email: user?.email ?? undefined,
    metadata: { kind: "validate", build_id: buildId, user_id: user?.id ?? "" },
    payment_intent_data: { metadata: { kind: "validate", build_id: buildId } },
  };

  // The payment form opens inside the page when the publishable key is set;
  // otherwise the payer goes to Stripe's own checkout page and comes back.
  if (body.embedded && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    const session = await stripe.checkout.sessions.create({
      ...common,
      ui_mode: "embedded",
      return_url: `${page}?paid={CHECKOUT_SESSION_ID}`,
    });
    return json({ client_secret: session.client_secret });
  }
  const session = await stripe.checkout.sessions.create({
    ...common,
    success_url: `${page}?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: page,
  });
  return json({ url: session.url });
}
