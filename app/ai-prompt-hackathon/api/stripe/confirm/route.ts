import { applySession, getStripe, json, NOT_SET_UP } from "@/lib/hackathon/server";

// When a payer comes back from Stripe, check the session with Stripe itself and
// record it. The webhook does the same, so this works with or without it.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  if (!stripe) return json({ error: NOT_SET_UP }, 503);
  const body = (await req.json().catch(() => ({}))) as { session_id?: string };
  const id = String(body.session_id ?? "");
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ error: "That payment link is not valid." }, 400);
  try {
    const session = await stripe.checkout.sessions.retrieve(id);
    const result = await applySession(session);
    return json({ ...result, paid: session.payment_status === "paid" || session.status === "complete" });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Could not check that payment." }, 500);
  }
}
