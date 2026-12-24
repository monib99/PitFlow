"use client";

/*
  PitFlow: platform admin (opens at /admin). For PitFlow's operator, not for any shop.
  Creating a shop also invites its owner; the create-shop Edge Function does the work
  and refuses anyone who is not a platform admin.
*/

import { useCallback, useEffect, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Icon } from "@/components/brand";
import { Badge, Card, Empty, PageHead, useToast } from "@/components/ui";
import { CopyLink } from "@/components/CopyLink";
import { Partners } from "@/components/Partners";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

type Shop = { id: string; name: string; created_at: string; people: number; owners: (string | null)[]; waiting: { email: string; token: string }[] };
type Created = { shop: { name: string }; invite: { email: string; token: string } };

async function callCreateShop<T>(options: { method: "GET" } | { method: "POST"; body: { shopName: string; ownerEmail: string } }): Promise<T> {
  const { data, error } = await supabase().functions.invoke("create-shop", options);
  if (!error) return data as T;
  if (error instanceof FunctionsHttpError) {
    const body = await (error.context as Response).json().catch(() => null);
    if (body?.error) throw new Error(body.error);
  }
  throw new Error("PitFlow could not be reached. Please try again.");
}

export default function AdminPage() {
  const { platformAdmin } = useAuth();
  if (!platformAdmin) return <Card><Empty icon="alert" title="This page is only for PitFlow's platform admin" /></Card>;
  return <Shops />;
}

function Shops() {
  const toast = useToast();
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const load = useCallback(async () => {
    try {
      const { shops } = await callCreateShop<{ shops: Shop[] }>({ method: "GET" });
      setShops(shops);
      setFailed(null);
    } catch (e) {
      setFailed((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setCreated(null);
    try {
      const made = await callCreateShop<Created>({ method: "POST", body: { shopName: name, ownerEmail: email } });
      setCreated(made);
      setName("");
      setEmail("");
      toast(`${made.shop.name} created`);
      load();
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      <PageHead title="Shops" sub="Every tyre shop on PitFlow. Create a shop here and its owner is invited to run it." />
      <div className="split">
        <Card className="rise">
          <div className="card-head">
            <h2>All shops</h2>
            {shops && <span className="sub">{shops.length} {shops.length === 1 ? "shop" : "shops"}</span>}
          </div>
          {failed && (
            <Empty icon="alert" title="Could not load the shops">
              {failed} <button className="btn sm" onClick={load}>Try again</button>
            </Empty>
          )}
          {!shops && !failed && <div className="skeleton" style={{ height: 120 }} />}
          {!failed && shops?.map((s) => (
            <div key={s.id} className="row wrap" style={{ padding: "12px 0", borderTop: "1px solid var(--border)" }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <b>{s.name}</b>
                <div className="small muted" style={{ overflowWrap: "anywhere" }}>
                  {[...s.owners, ...s.waiting.map((w) => w.email)].join(", ") || "No owner"}
                </div>
                <div className="small muted">
                  Created {new Date(s.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {s.people} {s.people === 1 ? "person" : "people"}
                </div>
              </div>
              {s.owners.length > 0 ? <Badge tone="teal">Owner joined</Badge> : s.waiting.length > 0 ? <Badge tone="amber">Waiting for owner</Badge> : <Badge>No owner</Badge>}
              {s.waiting.map((w) => <CopyLink key={w.token} token={w.token} email={w.email} />)}
            </div>
          ))}
        </Card>
        <div className="grid" style={{ gap: 16 }}>
        <Card className="rise">
          <h2 style={{ fontSize: 16, marginBottom: 12 }}>Create a shop</h2>
          <form onSubmit={create} className="grid" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="shop-name">Shop name</label>
              <input id="shop-name" className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="owner-email">Owner&apos;s email</label>
              <input id="owner-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {problem && <div role="alert" className="small" style={{ padding: 10, borderRadius: 10, fontWeight: 600, background: "var(--red-soft)", color: "var(--red-ink)" }}>{problem}</div>}
            <button className="btn primary" disabled={busy}>
              <Icon name="plus" size={15} /> {busy ? "Creating…" : "Create shop"}
            </button>
          </form>
          {created && (
            <div role="status" className="small" style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border)", lineHeight: 1.6 }}>
              <p style={{ margin: "0 0 10px" }}>
                <b>{created.shop.name}</b> is ready. Send this private link to <b>{created.invite.email}</b>. They open it, choose their own password and they&apos;re in. It works once.
              </p>
              <CopyLink token={created.invite.token} email={created.invite.email} />
            </div>
          )}
        </Card>
        <Partners />
        </div>
      </div>
    </>
  );
}
