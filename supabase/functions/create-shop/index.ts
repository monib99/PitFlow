/*
  PitFlow: create-shop. Only for platform admins (table platform_admins).
    GET   the shops that exist, with their owner's status and private link while waiting
    POST  { shopName, ownerEmail }: creates a shop and its owner's invitation together
  The secret key is read from this function's environment and never leaves it.
*/

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });

// Reasons create_shop_with_owner can refuse, in words the admin page can show.
const REFUSALS: Record<string, string> = {
  owner_already_in_a_shop: "That person already belongs to a shop. Use a different email for this owner.",
  owner_already_invited: "That email already has an invitation waiting. Use a different email for this owner.",
};

function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  const current = keys ? JSON.parse(keys).default : undefined;
  return current ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}

const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Please sign in." });
  const { data: who, error: authError } = await admin.auth.getUser(token);
  if (authError || !who.user) return reply(401, { error: "Please sign in again." });

  const { data: allowed, error: adminError } = await admin.rpc("is_platform_admin", { uid: who.user.id });
  if (adminError) {
    console.error("platform admin check failed", adminError);
    return reply(500, { error: "Could not check your access. Please try again." });
  }
  if (allowed !== true) return reply(403, { error: "Only a PitFlow platform admin can do this." });

  if (req.method === "GET") {
    const { data, error } = await admin
      .from("shops")
      .select("id, name, created_at, profiles(email, role), invites(email, role, accepted_at, token)")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("listing shops failed", error);
      return reply(500, { error: "Could not load the shops. Please try again." });
    }
    const shops = data.map((s) => ({
      id: s.id,
      name: s.name,
      created_at: s.created_at,
      people: s.profiles.filter((p) => p.role !== "pending").length,
      owners: s.profiles.filter((p) => p.role === "superadmin").map((p) => p.email),
      waiting: s.invites.filter((i) => i.role === "superadmin" && !i.accepted_at).map((i) => ({ email: i.email, token: i.token })),
    }));
    return reply(200, { shops });
  }

  if (req.method !== "POST") return reply(405, { error: "Not supported." });

  const body = await req.json().catch(() => null);
  const shopName = typeof body?.shopName === "string" ? body.shopName.trim() : "";
  const ownerEmail = typeof body?.ownerEmail === "string" ? body.ownerEmail.trim().toLowerCase() : "";
  if (!shopName || shopName.length > 120) return reply(400, { error: "Enter the shop's name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) return reply(400, { error: "Enter the owner's email address." });

  // One database function call, so the shop and the invitation are one transaction.
  const { data, error } = await admin.rpc("create_shop_with_owner", {
    shop_name: shopName,
    owner_email: ownerEmail,
    created_by: who.user.id,
  });
  if (error) {
    const reason = REFUSALS[error.message];
    if (reason) return reply(409, { error: reason });
    console.error("creating shop failed", error);
    return reply(500, { error: "Could not create the shop. Nothing was saved." });
  }
  return reply(201, data);
});
