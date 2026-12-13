import { NOT_SET_UP, TEAM_PRICE_CENTS, currentUser, getStripe, json, userDb } from "@/lib/hackathon/server";

// Upgrade a company to the Team plan: a monthly Stripe subscription.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  if (!stripe) return json({ error: NOT_SET_UP }, 503);
  const user = await currentUser(req);
  const db = userDb(req);
  if (!user || !db) return json({ error: "Sign in first." }, 401);

  const body = (await req.json().catch(() => ({}))) as { company_id?: string };
  const companyId = String(body.company_id ?? "");
  // Row-level security only returns companies the caller belongs to.
  const { data: company } = await db.from("hx_companies").select("id, name, plan").eq("id", companyId).maybeSingle();
  if (!company) return json({ error: "You are not on that company's team." }, 403);
  if (company.plan === "team") return json({ error: "This company is already on Team." }, 400);

  const origin = new URL(req.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: TEAM_PRICE_CENTS,
          recurring: { interval: "month" },
          product_data: { name: "BOFFO_ Hiring Hackathons · Team", description: `For ${company.name}` },
        },
      },
    ],
    customer_email: user.email ?? undefined,
    metadata: { kind: "team", company_id: company.id, user_id: user.id },
    subscription_data: { metadata: { company_id: company.id } },
    success_url: `${origin}/ai-prompt-hackathon/company?c=${company.id}&upgraded={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/ai-prompt-hackathon/company?c=${company.id}`,
  });
  return json({ url: session.url });
}
