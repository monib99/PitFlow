/*
  PitFlow: join-shop. Creates the account of someone holding an invitation's private link.
    POST  { token, name, password }
  The email address comes from the invitation, never from the caller. An account that is
  already in use is never touched here: that person signs in and uses accept_invite.
  The secret key is read from this function's environment and never leaves it.
*/

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });

function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  const current = keys ? JSON.parse(keys).default : undefined;
  return current ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}

const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const FAILED = "Could not create your account. Please try again.";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Not supported." });

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!UUID.test(token)) return reply(404, { error: "This link isn't valid." });
  if (password.length < 8) return reply(400, { error: "Choose a password with at least 8 characters." });
  if (new TextEncoder().encode(password).length > 72) return reply(400, { error: "That password is too long." });

  const { data: invite, error: lookupError } = await admin.rpc("invite_account", { invite_token: token }).maybeSingle<
    { email: string; user_id: string | null; confirmed: boolean; in_a_shop: boolean }
  >();
  if (lookupError) {
    console.error("invite lookup failed", lookupError);
    return reply(500, { error: FAILED });
  }
  if (!invite) return reply(404, { error: "This link has already been used or was cancelled." });
  if (invite.in_a_shop) return reply(409, { error: "This email already belongs to a shop." });
  if (invite.confirmed) return reply(409, { error: "This email already has an account. Sign in to join." });

  // Someone may have registered this address without confirming it. Nobody can have signed in
  // to such an account, so the person with the link takes it over and their password replaces the old one.
  const account = { password, email_confirm: true, user_metadata: { full_name: name || undefined } };
  const { data: made, error: accountError } = invite.user_id
    ? await admin.auth.admin.updateUserById(invite.user_id, account)
    : await admin.auth.admin.createUser({ email: invite.email, ...account });
  if (accountError || !made.user) {
    if (accountError?.code === "weak_password") return reply(400, { error: "That password is too easy to guess. Choose another." });
    if (accountError?.code === "email_exists") return reply(409, { error: "This email already has an account. Sign in to join." });
    console.error("creating account failed", accountError);
    return reply(500, { error: FAILED });
  }

  const { error: claimError } = await admin.rpc("claim_invite", {
    invite_token: token,
    claimer: made.user.id,
    claimer_name: name,
  });
  if (claimError) {
    console.error("claiming invite failed", claimError);
    return reply(500, { error: "Your account was made but isn't in the shop yet. Refresh this page and sign in to finish." });
  }
  return reply(201, { email: invite.email });
});
