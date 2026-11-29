"use client";

/*
  PitFlow: Dashboard  (opens at /)
  All figures below are DEMO DATA, not real business results.
*/

import Link from "next/link";
import AppShell from "@/components/AppShell";
import { C, Icon } from "@/components/brand";

const CARDS = [
  { label: "Today's Revenue", value: "£2,480", hint: "+12% vs last Saturday", icon: "pound", color: C.purple, bg: C.purpleSoft },
  { label: "Current Stock", value: "346 tyres", hint: "18 sizes running low", icon: "stock", color: C.teal, bg: C.tealSoft },
  { label: "Active Leads", value: "23", hint: "7 quotes awaiting reply", icon: "leads", color: "#B7791F", bg: C.amberSoft },
  { label: "Outstanding Tasks", value: "9", hint: "3 due today", icon: "tasks", color: C.red, bg: C.redSoft },
];

const TASKS = [
  { text: "Follow up quote for 4 tyres: James O'Connor", due: "Today", tone: "red" },
  { text: "Call Khan Plumbing about van MOT", due: "Today", tone: "red" },
  { text: "Reorder 205/55 R16 (4 left)", due: "Today", tone: "red" },
  { text: "Send winter tyre offer to inactive customers", due: "Tomorrow", tone: "amber" },
  { text: "Check supplier price list update", due: "This week", tone: "teal" },
];

const SALES = [
  { customer: "Midlands Taxis", item: "2 × 205/55 R16 + fitting", amount: "£186", time: "10:42" },
  { customer: "Sarah Mitchell", item: "Puncture repair", amount: "£25", time: "10:05" },
  { customer: "Priya Patel", item: "4 × 225/60 R17 + alignment", amount: "£472", time: "09:30" },
  { customer: "Walk-in", item: "1 × 195/55 R16", amount: "£79", time: "08:55" },
];

const tone = (t: string) =>
  t === "red" ? { color: C.red, bg: C.redSoft } : t === "amber" ? { color: "#B7791F", bg: C.amberSoft } : { color: "#0E8A7D", bg: C.tealSoft };

const panel: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20, minWidth: 0 };

export default function Dashboard() {
  return (
    <AppShell title="Dashboard" breadcrumb="Workspace / Dashboard">
      {/* Welcome banner */}
      <div
        style={{
          background: `linear-gradient(120deg, ${C.purple} 0%, #7B61FF 55%, ${C.teal} 130%)`,
          color: "#fff",
          borderRadius: 20,
          padding: "24px 26px",
          marginBottom: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Good morning 👋</div>
          <div style={{ opacity: 0.9, marginTop: 4, fontSize: 15 }}>You have 3 tasks due today and 7 quotes waiting for a reply.</div>
        </div>
        <Link href="/customers" style={{ background: "#fff", color: C.purple, fontWeight: 700, padding: "10px 16px", borderRadius: 12, textDecoration: "none", fontSize: 14 }}>
          View customers
        </Link>
      </div>

      <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, color: "#8A5A00", borderRadius: 12, padding: "10px 14px", fontSize: 13, marginBottom: 18 }}>
        <strong>Demo data only.</strong> These figures are examples, not real results.
      </div>

      {/* Overview cards */}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 18 }}>
        {CARDS.map((c) => (
          <div key={c.label} style={{ ...panel, padding: 18, flex: "1 1 200px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: C.muted, fontSize: 13, fontWeight: 600 }}>{c.label}</span>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: c.bg, color: c.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name={c.icon} />
              </span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>{c.value}</div>
            <div style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 600, color: c.color, background: c.bg, padding: "3px 8px", borderRadius: 99 }}>{c.hint}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 18 }}>
        {/* Outstanding tasks */}
        <section style={panel}>
          <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>Outstanding Tasks</h2>
          {TASKS.map((t) => {
            const s = tone(t.tone);
            return (
              <div key={t.text} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: `1px solid ${C.border}` }}>
                <span style={{ width: 18, height: 18, borderRadius: 6, border: `2px solid ${C.border}`, flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 14 }}>{t.text}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: s.color, background: s.bg, padding: "3px 8px", borderRadius: 99, whiteSpace: "nowrap" }}>{t.due}</span>
              </div>
            );
          })}
        </section>

        {/* Recent sales */}
        <section style={panel}>
          <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>Recent Sales</h2>
          {SALES.map((s) => (
            <div key={s.customer + s.time} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: `1px solid ${C.border}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{s.customer}</div>
                <div style={{ fontSize: 12, color: C.muted }}>
                  {s.item} · {s.time}
                </div>
              </div>
              <div style={{ fontWeight: 800 }}>{s.amount}</div>
            </div>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
