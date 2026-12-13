import Stripe from "stripe";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only helpers for the hackathon's API routes: Stripe, a service-role
// database client for writes only the server may make, and the signed-in user.

export const VALIDATE_CENTS = 100; // the $1 "would you pay for this?" payment
export const TEAM_PRICE_CENTS = Number(process.env.HX_TEAM_PRICE_CENTS ?? 4900); // the Team plan, per month

let stripe: Stripe | null = null;
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  stripe ??= new Stripe(key);
  return stripe;
}

export function serviceDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// The database as the caller, so row-level security and auth.uid() apply.
export function userDb(req: Request): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const auth = req.headers.get("authorization");
  if (!url || !anon || !auth) return null;
  return createClient(url, anon, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function currentUser(req: Request): Promise<{ id: string; email: string | null } | null> {
  const db = userDb(req);
  if (!db) return null;
  const { data } = await db.auth.getUser();
  return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const NOT_SET_UP = "Payments aren't switched on yet. The site owner needs to add their Stripe keys.";

// Apply a finished Checkout session: a $1 validation or a Team subscription.
// Safe to run more than once for the same session.
export async function applySession(s: Stripe.Checkout.Session): Promise<{ kind: string; applied: boolean }> {
  const db = serviceDb();
  const kind = s.metadata?.kind ?? "";
  if (!db) throw new Error("The server is missing its database key.");

  if (kind === "validate") {
    if (s.payment_status !== "paid") return { kind, applied: false };
    const { data, error } = await db.rpc("hx_record_payment", {
      p_session: s.id,
      p_build: s.metadata?.build_id,
      p_user: s.metadata?.user_id || null,
      p_amount: s.amount_total ?? VALIDATE_CENTS,
      p_currency: s.currency ?? "usd",
    });
    if (error) throw new Error(error.message);
    return { kind, applied: Boolean(data) };
  }

  if (kind === "team") {
    if (s.status !== "complete") return { kind, applied: false };
    const { error } = await db.rpc("hx_set_company_plan", {
      p_company: s.metadata?.company_id,
      p_plan: "team",
      p_customer: typeof s.customer === "string" ? s.customer : (s.customer?.id ?? null),
      p_subscription: typeof s.subscription === "string" ? s.subscription : (s.subscription?.id ?? null),
    });
    if (error) throw new Error(error.message);
    return { kind, applied: true };
  }

  return { kind, applied: false };
}
