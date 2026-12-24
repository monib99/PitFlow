"use client";

/*
  PitFlow: joining a shop with an invitation's private link (/join/#<code>).
  The code sits after the # so it is never sent to the web host or kept in its logs.
*/

import Link from "next/link";
import { useEffect, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Icon } from "@/components/brand";
import { AuthFrame } from "@/components/Login";
import { supabase } from "@/lib/supabase";

type Invite = { shop: string; email: string; has_account: boolean };
type State = { status: "loading" } | { status: "bad" } | { status: "offline" } | { status: "ready"; token: string; invite: Invite; signedIn: boolean };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PROBLEMS: Record<string, string> = {
  invite_not_found: "This link has already been used or was cancelled.",
  already_in_a_shop: "This account already belongs to a shop, so it can't join another. Ask to be invited with a different email.",
};

export default function JoinPage() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setState({ status: "loading" });
      const token = window.location.hash.slice(1);
      if (!UUID.test(token)) return setState({ status: "bad" });
      const [{ data, error }, { data: auth }] = await Promise.all([
        supabase().rpc("invite_details", { invite_token: token }).maybeSingle<Invite>(),
        supabase().auth.getSession(),
      ]);
      if (error) return setState({ status: "offline" });
      if (!data) return setState({ status: "bad" });
      setState({ status: "ready", token, invite: data, signedIn: auth.session?.user.email?.toLowerCase() === data.email.toLowerCase() });
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  if (state.status === "loading") return <AuthFrame><div className="skeleton" style={{ height: 220 }} /></AuthFrame>;
  if (state.status !== "ready") {
    const bad = state.status === "bad";
    return (
      <AuthFrame>
        <h2 style={{ fontSize: 26 }}>{bad ? "This link doesn't work" : "Could not open your invitation"}</h2>
        <p className="muted" style={{ margin: "8px 0 18px", lineHeight: 1.6 }}>
          {bad ? "It may have been used already or cancelled. If you've already joined, sign in. Otherwise ask whoever invited you for a new link." : "Check your internet connection, then refresh this page."}
        </p>
        <Link className="btn primary" href="/">Go to sign in</Link>
      </AuthFrame>
    );
  }

  const { token, invite, signedIn } = state;

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const failed = await (invite.has_account ? joinExisting() : joinNew());
    if (failed) {
      setProblem(failed);
      return setBusy(false);
    }
    // a full page load, so the app starts afresh as this person
    window.location.assign(new URL("../", window.location.href.split(/[?#]/)[0]).href);
  }

  /** Both return what went wrong, or null. */
  async function joinNew(): Promise<string | null> {
    const { error } = await supabase().functions.invoke("join-shop", { body: { token, name, password } });
    if (error) {
      const body = error instanceof FunctionsHttpError ? await (error.context as Response).json().catch(() => null) : null;
      return body?.error ?? "PitFlow could not be reached. Please try again.";
    }
    const { error: signInError } = await supabase().auth.signInWithPassword({ email: invite.email, password });
    return signInError ? "Your account is ready. Go to PitFlow's sign-in page and sign in." : null;
  }

  async function joinExisting(): Promise<string | null> {
    if (!signedIn) {
      const { error } = await supabase().auth.signInWithPassword({ email: invite.email, password });
      if (error) return error.message === "Invalid login credentials" ? "That password isn't right for this email." : error.message;
    }
    const { error } = await supabase().rpc("accept_invite", { invite_token: token });
    return error ? PROBLEMS[error.message] ?? "Could not join the shop. Please try again." : null;
  }

  return (
    <AuthFrame>
      <h2 style={{ fontSize: 26, overflowWrap: "anywhere" }}>Join {invite.shop}</h2>
      <p className="muted" style={{ margin: "6px 0 18px", lineHeight: 1.6 }}>
        {signedIn ? "You're signed in already, so there's nothing to fill in." : invite.has_account ? "You already have a PitFlow account. Sign in to join." : "Choose your own password. Nobody else at PitFlow can see it."}
      </p>
      <form onSubmit={join} className="grid" style={{ gap: 12 }}>
        <div className="field">
          <label htmlFor="join-email">Email</label>
          <input id="join-email" className="input" type="email" readOnly value={invite.email} autoComplete="username" />
        </div>
        {!invite.has_account && (
          <div className="field">
            <label htmlFor="join-name">Your name</label>
            <input id="join-name" className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        {!signedIn && (
          <div className="field">
            <label htmlFor="join-password">Password{!invite.has_account && " (at least 8 characters)"}</label>
            <input id="join-password" className="input" type="password" required minLength={invite.has_account ? undefined : 8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={invite.has_account ? "current-password" : "new-password"} />
          </div>
        )}
        {problem && <div role="alert" className="small" style={{ padding: 10, borderRadius: 10, fontWeight: 600, background: "var(--red-soft)", color: "var(--red-ink)" }}>{problem}</div>}
        <button className="btn primary" style={{ height: 46 }} disabled={busy}>
          {busy ? "Please wait…" : "Join shop"} {!busy && <Icon name="arrowRight" size={16} />}
        </button>
      </form>
    </AuthFrame>
  );
}
