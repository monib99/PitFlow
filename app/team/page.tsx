"use client";

/*
  PitFlow: Team and roles (opens at /team). Super admin only.
  The super admin invites someone by email and role, and sends them their private link.
  They open it, choose their own password and join this shop.
*/

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/brand";
import { Avatar, Badge, Card, Empty, PageHead, Segmented, useToast } from "@/components/ui";
import { ROLE_LABEL, Role, useAuth, Profile } from "@/lib/auth";
import { DEMO_MODE, supabase } from "@/lib/supabase";
import { fmtDate, initials } from "@/lib/data";
import { PayAndExpenses, Staff } from "@/components/TeamPay";
import { CopyLink } from "@/components/CopyLink";

type Tab = "Expenses" | "Staff & wages" | "Logins & roles";

export default function TeamPage() {
  const { can } = useAuth();
  const tabs: Tab[] = can.wages ? ["Expenses", "Staff & wages", "Logins & roles"] : ["Expenses"];
  const [tab, setTab] = useState<Tab>("Expenses");
  if (!can.expenses) return <Card><Empty icon="alert" title="Team & Pay is for managers and the owner" /></Card>;
  return (
    <>
      <PageHead title="Team & Pay" sub={can.wages ? "Your team, what you pay them and every business expense in one place." : "Record and check business expenses. Wages are only visible to the owner."}>
        {tabs.length > 1 && <Segmented value={tab} options={tabs} onChange={setTab} />}
      </PageHead>
      {tab === "Expenses" && <PayAndExpenses />}
      {tab === "Staff & wages" && can.wages && <Staff />}
      {tab === "Logins & roles" && can.team && <Logins />}
    </>
  );
}

const ROLES: { role: Role; what: string }[] = [
  { role: "superadmin", what: "Everything, including the team, profit, purchases and suppliers." },
  { role: "manager", what: "Everything except the team: sales, profit, purchases, stock, quotes and bookings." },
  { role: "staff", what: "Day-to-day work: sales, bookings, quotes, customers and stock. No profit figures or purchases." },
  { role: "pending", what: "Can't see anything until you choose a role." },
];
const TONE: Record<Role, "purple" | "teal" | "grey" | "amber"> = { superadmin: "purple", manager: "teal", staff: "grey", pending: "amber" };

const DEMO_TEAM: Profile[] = [
  { id: "1", shop_id: "demo", email: "owner@example.com", full_name: "Business Owner", role: "superadmin" },
  { id: "2", shop_id: "demo", email: "manager@example.com", full_name: "Shop Manager", role: "manager" },
  { id: "3", shop_id: "demo", email: "ali@example.com", full_name: "Ali", role: "staff" },
  { id: "4", shop_id: "demo", email: "new.starter@example.com", full_name: "New Starter", role: "pending" },
];

type Invite = { id: string; email: string; role: Role; created_at: string; token: string };

const DEMO_INVITES: Invite[] = [{ id: "i1", email: "fitter@example.com", role: "staff", created_at: "2026-12-20T09:00:00Z", token: "demo" }];

function Logins() {
  const { profile, can } = useAuth();
  const toast = useToast();
  const [team, setTeam] = useState<Profile[] | null>(DEMO_MODE ? DEMO_TEAM : null);
  const [invites, setInvites] = useState<Invite[]>(DEMO_MODE ? DEMO_INVITES : []);
  const [email, setEmail] = useState("");
  const [role, setInviteRole] = useState<Role>("staff");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (DEMO_MODE) return;
    // the shop filter matters: a person can always read their own profile too
    const [people, waiting] = await Promise.all([
      supabase().from("profiles").select("id, shop_id, email, full_name, role").eq("shop_id", profile.shop_id).order("created_at"),
      supabase().from("invites").select("id, email, role, created_at, token").is("accepted_at", null).order("created_at"),
    ]);
    const error = people.error ?? waiting.error;
    if (error) toast(error.message, "alert");
    if (people.data) setTeam(people.data as Profile[]);
    if (waiting.data) setInvites(waiting.data as Invite[]);
  }, [toast, profile.shop_id]);

  useEffect(() => {
    load();
  }, [load]);

  async function setRole(p: Profile, role: Role) {
    if (DEMO_MODE) {
      setTeam((t) => t?.map((x) => (x.id === p.id ? { ...x, role } : x)) ?? null);
      toast(`${p.full_name || p.email} is now ${ROLE_LABEL[role].toLowerCase()} (demo)`);
      return;
    }
    const { error } = await supabase().from("profiles").update({ role }).eq("id", p.id);
    if (error) return toast(error.message, "alert");
    toast(`${p.full_name || p.email} is now ${ROLE_LABEL[role].toLowerCase()}`);
    load();
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (busy) return;
    if (team?.some((p) => p.email?.toLowerCase() === address)) return toast(`${address} is already on your team`, "alert");
    if (invites.some((i) => i.email === address)) return toast(`${address} already has an invitation`, "alert");
    if (DEMO_MODE) {
      setInvites((l) => [...l, { id: address, email: address, role, created_at: new Date().toISOString(), token: "demo" }]);
      setEmail("");
      return toast(`${address} invited (demo)`);
    }
    setBusy(true);
    const { error } = await supabase().from("invites").insert({ shop_id: profile.shop_id, email: address, role, invited_by: profile.id });
    setBusy(false);
    if (error) return toast(error.code === "23505" ? `${address} has already been invited` : error.message, "alert");
    setEmail("");
    toast(`${address} invited as ${ROLE_LABEL[role].toLowerCase()}`);
    load();
  }

  async function cancelInvite(i: Invite) {
    if (!DEMO_MODE) {
      // only while it is still waiting: they may have joined since this page loaded
      const { data, error } = await supabase().from("invites").delete().eq("id", i.id).is("accepted_at", null).select("id");
      if (error) return toast(error.message, "alert");
      if (!data.length) {
        toast(`${i.email} has already joined or the invitation is gone`, "alert");
        return load();
      }
    }
    setInvites((l) => l.filter((x) => x.id !== i.id));
    toast(`Invitation for ${i.email} cancelled`);
  }

  if (!can.team) return <Card><Empty icon="alert" title="Only the super admin can manage the team" /></Card>;

  const pending = team?.filter((t) => t.role === "pending") ?? [];

  return (
    <>
      <div className="split">
        <div className="grid" style={{ gap: 16 }}>
          {pending.length > 0 && (
            <Card className="ai rise">
              <div className="card-head">
                <h2>Waiting for approval</h2>
                <Badge tone="amber">{pending.length}</Badge>
              </div>
              {pending.map((p) => (
                <div key={p.id} className="row wrap" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                  <Avatar name={p.email ?? p.id} text={initials(p.full_name || p.email || "?") || "?"} />
                  <div style={{ flex: 1 }}>
                    <b>{p.full_name || "No name"}</b>
                    <div className="small muted">{p.email}</div>
                  </div>
                  <button className="btn sm" onClick={() => setRole(p, "staff")}>Approve as staff</button>
                  <button className="btn sm primary" onClick={() => setRole(p, "manager")}>Approve as manager</button>
                </div>
              ))}
            </Card>
          )}
          {invites.length > 0 && (
            <Card className="rise">
              <div className="card-head">
                <h2>Invited, not joined yet</h2>
                <span className="sub">{invites.length}</span>
              </div>
              {invites.map((i) => (
                <div key={i.id} className="row wrap" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                  <div style={{ flex: 1, minWidth: 180, overflowWrap: "anywhere" }}>
                    <b>{i.email}</b>
                    <div className="small muted">Invited {fmtDate(i.created_at.slice(0, 10))}</div>
                  </div>
                  <Badge tone={TONE[i.role]}>{ROLE_LABEL[i.role]}</Badge>
                  <CopyLink token={i.token} email={i.email} />
                  <button className="btn sm" onClick={() => cancelInvite(i)} aria-label={`Cancel invitation for ${i.email}`}>Cancel</button>
                </div>
              ))}
            </Card>
          )}
          <Card className="rise">
            <div className="card-head">
              <h2>Everyone</h2>
              <span className="sub">{team?.length ?? 0} people</span>
            </div>
            {!team && <div className="skeleton" style={{ height: 120 }} />}
            {team?.map((p) => (
              <div key={p.id} className="row wrap" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                <Avatar name={p.email ?? p.id} text={initials(p.full_name || p.email || "?") || "?"} />
                <div style={{ flex: 1 }}>
                  <b>{p.full_name || "No name"}</b> {p.id === profile.id && <span className="small muted">(you)</span>}
                  <div className="small muted">{p.email}</div>
                </div>
                {p.id === profile.id ? (
                  <Badge tone={TONE[p.role]}>{ROLE_LABEL[p.role]}</Badge>
                ) : (
                  <select className="input" style={{ width: "auto", height: 36 }} value={p.role} aria-label={`Role for ${p.email}`} onChange={(e) => setRole(p, e.target.value as Role)}>
                    {ROLES.map((r) => (
                      <option key={r.role} value={r.role}>{ROLE_LABEL[r.role]}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </Card>
        </div>
        <div className="grid sticky" style={{ gap: 16 }}>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 12 }}>Invite someone</h2>
            <form onSubmit={invite} className="grid" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="invite-email">Email</label>
                <input id="invite-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="invite-role">Role</label>
                <select id="invite-role" className="input" value={role} onChange={(e) => setInviteRole(e.target.value as Role)}>
                  {(["staff", "manager", "superadmin"] as Role[]).map((r) => (
                    <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                  ))}
                </select>
              </div>
              <button className="btn primary" disabled={busy}>
                <Icon name="plus" size={15} /> {busy ? "Inviting…" : "Invite"}
              </button>
            </form>
            <p className="small muted" style={{ margin: "12px 0 0", lineHeight: 1.6 }}>
              PitFlow doesn&apos;t send an email. After inviting someone, copy their private link and send it to them. It works once, and only for them.
            </p>
          </Card>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 6 }}>What each role can do</h2>
            {ROLES.map((r) => (
              <div key={r.role} style={{ padding: "9px 0", borderTop: "1px solid var(--border)" }}>
                <Badge tone={TONE[r.role]}>{ROLE_LABEL[r.role]}</Badge>
                <div className="small muted" style={{ marginTop: 4 }}>{r.what}</div>
              </div>
            ))}
            <div className="row small muted" style={{ marginTop: 8 }}>
              <Icon name="alert" size={13} /> The database enforces these rules too, not just the screens.
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
