import type Stripe from "stripe";
import { applySession, getStripe, json, serviceDb } from "@/lib/hackathon/server";

// Stripe webhook: records $1 payments and moves companies on and off the Team
// plan. Point a Stripe webhook at /ai-prompt-hackathon/api/stripe/webhook with
// checkout.session.completed and customer.subscription.deleted, and set
// STRIPE_WEBHOOK_SECRET.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return json({ error: "Webhook not configured." }, 503);

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return json({ error: "Bad signature." }, 400);
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await applySession(event.data.object as Stripe.Checkout.Session);
    }
    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const company = sub.metadata?.company_id;
      const db = serviceDb();
      if (company && db) {
        await db.rpc("hx_set_company_plan", { p_company: company, p_plan: "trial", p_customer: null, p_subscription: null });
      }
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed." }, 500);
  }
  return json({ received: true });
}
