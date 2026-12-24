"use client";

/* On the admin page: who else can open the Management page. */

import { useCallback, useEffect, useState } from "react";
import { Icon } from "./brand";
import { Card, useToast } from "./ui";
import { supabase } from "@/lib/supabase";

type Partner = { user_id: string; email: string };
const PROBLEMS: Record<string, string> = {
  no_account: "No PitFlow account uses that email yet. Ask them to create one and confirm it first.",
  already_admin: "That person is already a platform admin.",
};

export function Partners() {
  const toast = useToast();
  const [list, setList] = useState<Partner[] | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("platform_partners").select("user_id, email").order("created_at");
    if (error) toast("Could not load the partners", "alert");
    setList((data as Partner[] | null) ?? []);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase().rpc("add_platform_partner", { partner_email: email });
    setBusy(false);
    if (error) return toast(PROBLEMS[error.message] ?? "Could not add them. Please try again.", "alert");
    toast("Partner added");
    setEmail("");
    load();
  }

  async function remove(p: Partner) {
    const { error } = await supabase().from("platform_partners").delete().eq("user_id", p.user_id);
    if (error) return toast(error.message, "alert");
    toast(`${p.email} can no longer open Management`);
    load();
  }

  return (
    <Card className="rise">
      <h2 style={{ fontSize: 16, marginBottom: 6 }}>Partners</h2>
      <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
        Partners can open the Management page: they see the list of shops and share tasks. They can&apos;t open this page or create shops.
      </p>
      {list?.map((p) => (
        <div key={p.user_id} className="row wrap" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
          <span className="small" style={{ flex: 1, fontWeight: 600, overflowWrap: "anywhere" }}>{p.email}</span>
          <button className="btn sm" onClick={() => remove(p)} aria-label={`Remove ${p.email}`}>Remove</button>
        </div>
      ))}
      <form onSubmit={add} className="grid" style={{ gap: 12, marginTop: 6 }}>
        <div className="field">
          <label htmlFor="partner-email">Partner&apos;s email</label>
          <input id="partner-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button className="btn" disabled={busy}>
          <Icon name="plus" size={15} /> Add partner
        </button>
      </form>
    </Card>
  );
}
