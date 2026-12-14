"use client";

/*
  PitFlow: Team and roles (opens at /team). Super admin only.
  New people create their own account (with their own password) from the
  sign-in page; they wait here until the super admin gives them a role.
*/

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/brand";
import { Avatar, Badge, Card, Empty, PageHead, Segmented, useToast } from "@/components/ui";
import { ROLE_LABEL, Role, useAuth, Profile } from "@/lib/auth";
import { DEMO_MODE, supabase } from "@/lib/supabase";
import { initials } from "@/lib/data";
import { PayAndExpenses, Staff } from "@/components/TeamPay";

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
  { role: "pending", what: "Signed up but can't see anything until you choose a role." },
];
const TONE: Record<Role, "purple" | "teal" | "grey" | "amber"> = { superadmin: "purple", manager: "teal", staff: "grey", pending: "amber" };

const DEMO_TEAM: Profile[] = [
  { id: "1", shop_id: "demo", email: "owner@example.com", full_name: "Business Owner", role: "superadmin" },
  { id: "2", shop_id: "demo", email: "manager@example.com", full_name: "Shop Manager", role: "manager" },
  { id: "3", shop_id: "demo", email: "ali@example.com", full_name: "Ali", role: "staff" },
  { id: "4", shop_id: "demo", email: "new.starter@example.com", full_name: "New Starter", role: "pending" },
];

function Logins() {
  const { profile, can } = useAuth();
  const toast = useToast();
  const [team, setTeam] = useState<Profile[] | null>(DEMO_MODE ? DEMO_TEAM : null);

  const load = useCallback(async () => {
    if (DEMO_MODE) return;
    const { data, error } = await supabase().from("profiles").select("id, shop_id, email, full_name, role").order("created_at");
    if (error) toast(error.message, "alert");
    else setTeam(data as Profile[]);
  }, [toast]);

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
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Adding someone</h2>
            <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
              <li>Send them the PitFlow link.</li>
              <li>They click <b>Create account</b> and pick their own password.</li>
              <li>They show up here under <b>Waiting for approval</b>. Choose their role.</li>
            </ol>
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
