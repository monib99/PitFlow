"use client";

/* Sign-in and sign-up screens. Everyone chooses their own password; Claude never sees it. */

import Link from "next/link";
import { useState } from "react";
import { Icon, TyreLogo } from "./brand";
import { Segmented } from "./ui";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/lib/auth";

function here() {
  return typeof window === "undefined" ? undefined : window.location.origin + window.location.pathname;
}

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <section className="auth-brand">
        <svg className="tyre-art" width="520" height="520" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="0.9">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" />
        </svg>
        <div className="row" style={{ gap: 12, position: "relative" }}>
          <TyreLogo size={44} />
          <div>
            <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 22 }}>PitFlow</div>
            <div style={{ opacity: 0.7, fontSize: 13 }}>Your business. In motion.</div>
          </div>
        </div>
        <div style={{ position: "relative" }}>
          <h1 style={{ fontSize: "clamp(30px, 3.6vw, 44px)", lineHeight: 1.08, maxWidth: 460 }}>More profit. Less paperwork. More control.</h1>
          <div className="grid" style={{ gap: 10, marginTop: 22, maxWidth: 420 }}>
            {["See the profit on every sale, not just the takings", "Snap supplier invoices instead of typing them", "Know what your team is doing when you are away"].map((t) => (
              <div key={t} className="row" style={{ gap: 10, opacity: 0.9 }}>
                <span style={{ width: 22, height: 22, borderRadius: 7, background: "rgba(255,255,255,.16)", display: "grid", placeItems: "center" }}>
                  <Icon name="check" size={13} stroke={3} />
                </span>
                {t}
              </div>
            ))}
          </div>
        </div>
        <div style={{ position: "relative", opacity: 0.6, fontSize: 12 }}>Built for independent tyre shops and garages.</div>
      </section>
      <section className="auth-form">
        <div style={{ width: "100%", maxWidth: 380 }} className="rise">
          {children}
        </div>
      </section>
    </div>
  );
}

export function Login() {
  const [mode, setMode] = useState<"Sign in" | "Create account">("Sign in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "red" | "teal"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = supabase();
    if (mode === "Sign in") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg({ tone: "red", text: error.message === "Invalid login credentials" ? "That email and password don't match." : error.message });
    } else {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: here() } });
      if (error) setMsg({ tone: "red", text: error.message });
      else if (!data.session) setMsg({ tone: "teal", text: "Check your email and click the link to confirm your account." });
    }
    setBusy(false);
  }

  async function forgot() {
    if (!email) return setMsg({ tone: "red", text: "Type your email first, then click Forgot password." });
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: here() });
    setMsg(error ? { tone: "red", text: error.message } : { tone: "teal", text: "If that email has an account, a reset link is on its way." });
  }

  return (
    <AuthFrame>
      <h2 style={{ fontSize: 26 }}>{mode === "Sign in" ? "Welcome back" : "Create your account"}</h2>
      <p className="muted" style={{ margin: "6px 0 18px" }}>
        {mode === "Sign in" ? "Sign in to your shop." : "Been invited to a shop? Open the private link you were sent instead."}
      </p>
      <Segmented value={mode} options={["Sign in", "Create account"]} onChange={(m) => { setMode(m); setMsg(null); }} />
      <form onSubmit={submit} className="grid" style={{ gap: 12, marginTop: 18 }}>
        {mode === "Create account" && (
          <div className="field">
            <label htmlFor="an">Your name</label>
            <input id="an" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <div className="field">
          <label htmlFor="ae">Email</label>
          <input id="ae" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="ap">Password</label>
          <input id="ap" className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "Sign in" ? "current-password" : "new-password"} />
        </div>
        {msg && (
          <div className="small" style={{ padding: 10, borderRadius: 10, fontWeight: 600, background: `var(--${msg.tone}-soft)`, color: `var(--${msg.tone}-ink)` }}>{msg.text}</div>
        )}
        <button className="btn primary" style={{ height: 46 }} disabled={busy}>
          {busy ? "Please wait…" : mode}
          {!busy && <Icon name="arrowRight" size={16} />}
        </button>
        {mode === "Sign in" && (
          <button type="button" className="btn ghost sm" onClick={forgot}>
            Forgot password?
          </button>
        )}
      </form>
    </AuthFrame>
  );
}

export function Pending({ profile, platformTeam, onSignOut }: { profile: Profile; platformTeam: boolean; onSignOut: () => void }) {
  return (
    <AuthFrame>
      <div className="empty" style={{ textAlign: "left", padding: 0 }}>
        <div className="ic" style={{ margin: "0 0 14px" }}>
          <Icon name="clock" size={22} />
        </div>
      </div>
      <h2 style={{ fontSize: 26 }}>Almost there</h2>
      <p className="muted" style={{ margin: "8px 0 18px", lineHeight: 1.6 }}>
        You are signed in as <b style={{ color: "var(--ink)" }}>{profile.email}</b>. {profile.shop_id
          ? <>Your shop&apos;s super admin still needs to give you a role on the Team page. Then refresh.</>
          : <>This email isn&apos;t linked to a shop yet. Ask your shop&apos;s owner to invite this exact address, then open the private link they send you.</>}
      </p>
      <div className="row">
        <button className="btn primary" onClick={() => window.location.reload()}>
          <Icon name="refresh" size={15} /> Refresh
        </button>
        <button className="btn" onClick={onSignOut}>
          <Icon name="logout" size={15} /> Sign out
        </button>
        {platformTeam && <Link className="btn" href="/management">Management</Link>}
      </div>
    </AuthFrame>
  );
}
