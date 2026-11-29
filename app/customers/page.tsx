"use client";

/*
  PitFlow: Customers & Vehicles screen  (opens at /customers)

  IMPORTANT: Everything on this page is DEMO DATA. The names, phone numbers
  and registrations are made up. Customers or vehicles you add here are kept
  in memory only and disappear when you refresh the page, until the
  Supabase database is connected.
*/

import { useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import { C, Icon } from "@/components/brand";

/* ---------- Types ---------- */
type Vehicle = {
  id: string;
  reg: string;
  make: string;
  model: string;
  year: number;
  tyreSize: string;
  mileage: number;
  motDue: string; // YYYY-MM-DD
  lastVisit: string; // YYYY-MM-DD
};

type Customer = {
  id: string;
  name: string;
  type: "Private" | "Business";
  phone: string;
  email: string;
  town: string;
  notes: string;
  totalSpend: number;
  openQuotes: number;
  vehicles: Vehicle[];
};

/* ---------- Demo data (fictional) ---------- */
function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const DEMO_CUSTOMERS: Customer[] = [
  {
    id: "c1",
    name: "Sarah Mitchell",
    type: "Private",
    phone: "07700 900123",
    email: "sarah.m@example.com",
    town: "Leicester",
    notes: "Prefers text messages. Asked about winter tyres last visit.",
    totalSpend: 684,
    openQuotes: 1,
    vehicles: [
      { id: "v1", reg: "AB21 XYZ", make: "Ford", model: "Focus", year: 2021, tyreSize: "205/55 R16", mileage: 28400, motDue: daysFromToday(18), lastVisit: daysFromToday(-95) },
    ],
  },
  {
    id: "c2",
    name: "Khan Plumbing Ltd",
    type: "Business",
    phone: "0116 496 0458",
    email: "office@khanplumbing.example",
    town: "Loughborough",
    notes: "Fleet of 3 vans. Invoice monthly. Contact: Imran.",
    totalSpend: 3920,
    openQuotes: 2,
    vehicles: [
      { id: "v2", reg: "KP19 VAN", make: "Ford", model: "Transit Custom", year: 2019, tyreSize: "215/65 R16C", mileage: 87200, motDue: daysFromToday(9), lastVisit: daysFromToday(-40) },
      { id: "v3", reg: "KP20 FLT", make: "Vauxhall", model: "Vivaro", year: 2020, tyreSize: "215/65 R16C", mileage: 64150, motDue: daysFromToday(120), lastVisit: daysFromToday(-40) },
      { id: "v4", reg: "KP22 PLM", make: "Volkswagen", model: "Transporter", year: 2022, tyreSize: "215/65 R16C", mileage: 31900, motDue: daysFromToday(210), lastVisit: daysFromToday(-150) },
    ],
  },
  {
    id: "c3",
    name: "James O'Connor",
    type: "Private",
    phone: "07700 900456",
    email: "j.oconnor@example.com",
    town: "Hinckley",
    notes: "Rejected quote for 4 premium tyres — price-sensitive. Follow up with mid-range option.",
    totalSpend: 215,
    openQuotes: 1,
    vehicles: [
      { id: "v5", reg: "JO17 CAR", make: "BMW", model: "3 Series", year: 2017, tyreSize: "225/45 R18", mileage: 92300, motDue: daysFromToday(45), lastVisit: daysFromToday(-30) },
    ],
  },
  {
    id: "c4",
    name: "Priya Patel",
    type: "Private",
    phone: "07700 900789",
    email: "priya.p@example.com",
    town: "Leicester",
    notes: "",
    totalSpend: 1140,
    openQuotes: 0,
    vehicles: [
      { id: "v6", reg: "PP68 KIA", make: "Kia", model: "Sportage", year: 2018, tyreSize: "225/60 R17", mileage: 55600, motDue: daysFromToday(-5), lastVisit: daysFromToday(-370) },
      { id: "v7", reg: "PP23 EVE", make: "Tesla", model: "Model 3", year: 2023, tyreSize: "235/45 R18", mileage: 14200, motDue: daysFromToday(600), lastVisit: daysFromToday(-60) },
    ],
  },
  {
    id: "c5",
    name: "Midlands Taxis",
    type: "Business",
    phone: "0116 496 0901",
    email: "fleet@midlandstaxis.example",
    town: "Coventry",
    notes: "High mileage. Puncture repairs often. Good candidate for a tyre plan.",
    totalSpend: 5275,
    openQuotes: 0,
    vehicles: [
      { id: "v8", reg: "MT70 TAX", make: "Toyota", model: "Corolla Hybrid", year: 2020, tyreSize: "205/55 R16", mileage: 168400, motDue: daysFromToday(25), lastVisit: daysFromToday(-12) },
      { id: "v9", reg: "MT71 CAB", make: "Skoda", model: "Octavia", year: 2021, tyreSize: "205/55 R17", mileage: 142900, motDue: daysFromToday(75), lastVisit: daysFromToday(-20) },
    ],
  },
  {
    id: "c6",
    name: "Tom Hughes",
    type: "Private",
    phone: "07700 900321",
    email: "tom.h@example.com",
    town: "Nuneaton",
    notes: "Not seen for over a year.",
    totalSpend: 360,
    openQuotes: 0,
    vehicles: [
      { id: "v10", reg: "TH15 MIN", make: "Mini", model: "Cooper", year: 2015, tyreSize: "195/55 R16", mileage: 71800, motDue: daysFromToday(60), lastVisit: daysFromToday(-420) },
    ],
  },
];

/* ---------- Helpers ---------- */
function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + "T00:00:00");
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function motStatus(dateStr: string): { label: string; color: string; bg: string } {
  const d = daysUntil(dateStr);
  if (d < 0) return { label: `MOT overdue by ${-d} day${d === -1 ? "" : "s"}`, color: C.red, bg: C.redSoft };
  if (d <= 30) return { label: `MOT due in ${d} day${d === 1 ? "" : "s"}`, color: "#B7791F", bg: C.amberSoft };
  return { label: `MOT ${formatDate(dateStr)}`, color: "#0E8A7D", bg: C.tealSoft };
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

const money = (n: number) => "£" + n.toLocaleString("en-GB");

function NumberPlate({ reg }: { reg: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        background: "#FFD43B",
        color: "#111",
        fontWeight: 800,
        letterSpacing: 1.5,
        fontFamily: "'Arial Black', Arial, sans-serif",
        fontSize: 14,
        padding: "4px 10px",
        borderRadius: 5,
        border: "1.5px solid #222",
      }}
    >
      {reg}
    </span>
  );
}

function StatCard({ label, value, hint, color, bg }: { label: string; value: string | number; hint: string; color: string; bg: string }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 18, flex: "1 1 180px", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.muted, fontSize: 13, fontWeight: 600 }}>
        <span style={{ width: 10, height: 10, borderRadius: 99, background: color, display: "inline-block" }} />
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, color: C.text, marginTop: 6 }}>{value}</div>
      <div style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 600, color, background: bg, padding: "3px 8px", borderRadius: 99 }}>{hint}</div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: `1px solid ${C.border}`,
  fontSize: 14,
  color: C.text,
  background: "#fff",
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: C.muted, display: "block", marginBottom: 4 };

function primaryButton(extra: React.CSSProperties = {}): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: C.purple,
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "10px 14px",
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
    ...extra,
  };
}

/* ---------- Modal ---------- */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(20,22,40,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 50 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: "#fff", borderRadius: 18, width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto", padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, color: C.text }}>{title}</h2>
          <button onClick={onClose} aria-label="Close" style={{ background: "transparent", border: "none", cursor: "pointer", color: C.muted }}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Main page ---------- */
export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>(DEMO_CUSTOMERS);
  const [selectedId, setSelectedId] = useState<string>(DEMO_CUSTOMERS[0].id);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"All" | "Private" | "Business" | "MOT soon">("All");
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [showAddVehicle, setShowAddVehicle] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s/g, "");
    return customers.filter((c) => {
      if (filter === "Private" && c.type !== "Private") return false;
      if (filter === "Business" && c.type !== "Business") return false;
      if (filter === "MOT soon" && !c.vehicles.some((v) => daysUntil(v.motDue) <= 30)) return false;
      if (!q) return true;
      const haystack = [c.name, c.phone, c.email, c.town, ...c.vehicles.map((v) => `${v.reg} ${v.make} ${v.model}`)]
        .join(" ")
        .toLowerCase()
        .replace(/\s/g, "");
      return haystack.includes(q);
    });
  }, [customers, search, filter]);

  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const totalVehicles = customers.reduce((n, c) => n + c.vehicles.length, 0);
  const motSoon = customers.reduce((n, c) => n + c.vehicles.filter((v) => daysUntil(v.motDue) <= 30).length, 0);
  const openQuotes = customers.reduce((n, c) => n + c.openQuotes, 0);

  /* ----- Add customer form state ----- */
  const emptyCustomer = { name: "", type: "Private" as "Private" | "Business", phone: "", email: "", town: "", notes: "", reg: "", make: "", model: "", tyreSize: "" };
  const [newCust, setNewCust] = useState(emptyCustomer);

  function saveCustomer() {
    if (!newCust.name.trim()) return;
    const id = "c" + Date.now();
    const vehicles: Vehicle[] = newCust.reg.trim()
      ? [
          {
            id: "v" + Date.now(),
            reg: newCust.reg.trim().toUpperCase(),
            make: newCust.make.trim() || "Unknown",
            model: newCust.model.trim(),
            year: new Date().getFullYear(),
            tyreSize: newCust.tyreSize.trim() || "—",
            mileage: 0,
            motDue: daysFromToday(365),
            lastVisit: daysFromToday(0),
          },
        ]
      : [];
    const c: Customer = {
      id,
      name: newCust.name.trim(),
      type: newCust.type,
      phone: newCust.phone.trim(),
      email: newCust.email.trim(),
      town: newCust.town.trim(),
      notes: newCust.notes.trim(),
      totalSpend: 0,
      openQuotes: 0,
      vehicles,
    };
    setCustomers((prev) => [c, ...prev]);
    setSelectedId(id);
    setNewCust(emptyCustomer);
    setShowAddCustomer(false);
  }

  /* ----- Add vehicle form state ----- */
  const emptyVehicle = { reg: "", make: "", model: "", year: "", tyreSize: "", mileage: "", motDue: "" };
  const [newVeh, setNewVeh] = useState(emptyVehicle);

  function saveVehicle() {
    if (!selected || !newVeh.reg.trim()) return;
    const v: Vehicle = {
      id: "v" + Date.now(),
      reg: newVeh.reg.trim().toUpperCase(),
      make: newVeh.make.trim() || "Unknown",
      model: newVeh.model.trim(),
      year: Number(newVeh.year) || new Date().getFullYear(),
      tyreSize: newVeh.tyreSize.trim() || "—",
      mileage: Number(newVeh.mileage) || 0,
      motDue: newVeh.motDue || daysFromToday(365),
      lastVisit: daysFromToday(0),
    };
    setCustomers((prev) => prev.map((c) => (c.id === selected.id ? { ...c, vehicles: [...c.vehicles, v] } : c)));
    setNewVeh(emptyVehicle);
    setShowAddVehicle(false);
  }

  return (
    <AppShell
      title="Customers & Vehicles"
      breadcrumb="Workspace / Customers"
      action={
        <button style={primaryButton()} onClick={() => setShowAddCustomer(true)}>
          <Icon name="plus" /> Add customer
        </button>
      }
    >
      <style>{`
        .pf-row:hover { background: ${C.purpleSoft}; }
        .pf-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 18px; }
        @media (max-width: 1000px) { .pf-layout { grid-template-columns: 1fr; } }
      `}</style>
        {/* Demo notice */}
        <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, color: "#8A5A00", borderRadius: 12, padding: "10px 14px", fontSize: 13, marginBottom: 18 }}>
          <strong>Demo data only.</strong> These customers are made up. Anything you add is not saved yet and will disappear when you refresh.
        </div>

        {/* Stats */}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 18 }}>
          <StatCard label="Customers" value={customers.length} hint={`${customers.filter((c) => c.type === "Business").length} business accounts`} color={C.purple} bg={C.purpleSoft} />
          <StatCard label="Vehicles on file" value={totalVehicles} hint="Linked to customers" color={C.teal} bg={C.tealSoft} />
          <StatCard label="MOT due ≤ 30 days" value={motSoon} hint="Chance to book them in" color="#B7791F" bg={C.amberSoft} />
          <StatCard label="Open quotes" value={openQuotes} hint="Waiting for a reply" color={C.red} bg={C.redSoft} />
        </div>

        <div className="pf-layout">
          {/* ---------- Customer list ---------- */}
          <section style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 16, minWidth: 0 }}>
            <div style={{ position: "relative", marginBottom: 12 }}>
              <span style={{ position: "absolute", left: 12, top: 11, color: C.muted }}>
                <Icon name="search" />
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, town or registration…"
                style={{ ...inputStyle, paddingLeft: 38 }}
              />
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              {(["All", "Private", "Business", "MOT soon"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 99,
                    border: `1px solid ${filter === f ? C.purple : C.border}`,
                    background: filter === f ? C.purple : "#fff",
                    color: filter === f ? "#fff" : C.text,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {filtered.length === 0 && <div style={{ padding: 24, textAlign: "center", color: C.muted, fontSize: 14 }}>No customers match your search.</div>}
              {filtered.map((c) => {
                const isSel = c.id === selectedId;
                const urgent = c.vehicles.some((v) => daysUntil(v.motDue) <= 30);
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={isSel ? undefined : "pf-row"}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      textAlign: "left",
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: `1px solid ${isSel ? C.purple : "transparent"}`,
                      background: isSel ? C.purpleSoft : "transparent",
                      cursor: "pointer",
                      color: C.text,
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 99,
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: 14,
                        color: c.type === "Business" ? "#0E8A7D" : C.purple,
                        background: c.type === "Business" ? C.tealSoft : C.purpleSoft,
                      }}
                    >
                      {initials(c.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: C.muted }}>
                        {c.vehicles.length} vehicle{c.vehicles.length === 1 ? "" : "s"} · {c.town || "—"}
                      </div>
                    </div>
                    {urgent && <span style={{ fontSize: 11, fontWeight: 700, color: "#B7791F", background: C.amberSoft, padding: "3px 8px", borderRadius: 99, flexShrink: 0 }}>MOT</span>}
                    {c.openQuotes > 0 && <span style={{ fontSize: 11, fontWeight: 700, color: C.red, background: C.redSoft, padding: "3px 8px", borderRadius: 99, flexShrink: 0 }}>Quote</span>}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ---------- Customer detail ---------- */}
          <section style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20, minWidth: 0 }}>
            {!selected ? (
              <div style={{ color: C.muted, textAlign: "center", padding: 40 }}>Select a customer to see their details.</div>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{selected.name}</h2>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: "3px 10px",
                          borderRadius: 99,
                          color: selected.type === "Business" ? "#0E8A7D" : C.purple,
                          background: selected.type === "Business" ? C.tealSoft : C.purpleSoft,
                        }}
                      >
                        {selected.type}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 10, fontSize: 14, color: C.muted }}>
                      {selected.phone && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="phone" />{selected.phone}</span>}
                      {selected.email && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="mail" />{selected.email}</span>}
                      {selected.town && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="pin" />{selected.town}</span>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    <div style={{ background: C.bg, borderRadius: 12, padding: "8px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}>TOTAL SPEND</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}>{money(selected.totalSpend)}</div>
                    </div>
                    <div style={{ background: C.bg, borderRadius: 12, padding: "8px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}>OPEN QUOTES</div>
                      <div style={{ fontSize: 18, fontWeight: 800 }}>{selected.openQuotes}</div>
                    </div>
                  </div>
                </div>

                {selected.notes && (
                  <div style={{ marginTop: 16, background: C.purpleSoft, borderRadius: 12, padding: "10px 14px", fontSize: 14 }}>
                    <span style={{ fontWeight: 700, color: C.purple }}>Notes: </span>
                    {selected.notes}
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Vehicles ({selected.vehicles.length})</h3>
                  <button style={primaryButton({ background: C.teal, padding: "8px 12px", fontSize: 13 })} onClick={() => setShowAddVehicle(true)}>
                    <Icon name="plus" /> Add vehicle
                  </button>
                </div>

                {selected.vehicles.length === 0 && (
                  <div style={{ border: `1px dashed ${C.border}`, borderRadius: 12, padding: 24, textAlign: "center", color: C.muted, fontSize: 14 }}>
                    No vehicles yet. Click “Add vehicle” to link one.
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
                  {selected.vehicles.map((v) => {
                    const mot = motStatus(v.motDue);
                    return (
                      <div key={v.id} style={{ border: `1px solid ${C.border}`, borderRadius: 14, padding: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <NumberPlate reg={v.reg} />
                          <span style={{ fontSize: 12, color: C.muted }}>{v.year}</span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 15, marginTop: 10 }}>
                          {v.make} {v.model}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10, fontSize: 13 }}>
                          <div>
                            <div style={{ color: C.muted, fontSize: 11, fontWeight: 700 }}>TYRE SIZE</div>
                            <div style={{ fontWeight: 600 }}>{v.tyreSize}</div>
                          </div>
                          <div>
                            <div style={{ color: C.muted, fontSize: 11, fontWeight: 700 }}>MILEAGE</div>
                            <div style={{ fontWeight: 600 }}>{v.mileage ? v.mileage.toLocaleString("en-GB") : "—"}</div>
                          </div>
                          <div style={{ gridColumn: "1 / -1" }}>
                            <div style={{ color: C.muted, fontSize: 11, fontWeight: 700 }}>LAST VISIT</div>
                            <div style={{ fontWeight: 600 }}>{formatDate(v.lastVisit)}</div>
                          </div>
                        </div>
                        <div style={{ marginTop: 10, display: "inline-block", fontSize: 12, fontWeight: 700, color: mot.color, background: mot.bg, padding: "4px 10px", borderRadius: 99 }}>
                          {mot.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      {/* ---------- Add customer modal ---------- */}
      {showAddCustomer && (
        <Modal title="Add customer" onClose={() => setShowAddCustomer(false)}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Name *</label>
              <input style={inputStyle} value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} placeholder="e.g. Jane Smith" />
            </div>
            <div>
              <label style={labelStyle}>Type</label>
              <select style={inputStyle} value={newCust.type} onChange={(e) => setNewCust({ ...newCust, type: e.target.value as "Private" | "Business" })}>
                <option>Private</option>
                <option>Business</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Town</label>
              <input style={inputStyle} value={newCust.town} onChange={(e) => setNewCust({ ...newCust, town: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Phone</label>
              <input style={inputStyle} value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Email</label>
              <input style={inputStyle} value={newCust.email} onChange={(e) => setNewCust({ ...newCust, email: e.target.value })} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Notes</label>
              <textarea style={{ ...inputStyle, minHeight: 60, resize: "vertical" }} value={newCust.notes} onChange={(e) => setNewCust({ ...newCust, notes: e.target.value })} />
            </div>
            <div style={{ gridColumn: "1 / -1", fontWeight: 800, fontSize: 14, marginTop: 4 }}>First vehicle (optional)</div>
            <div>
              <label style={labelStyle}>Registration</label>
              <input style={inputStyle} value={newCust.reg} onChange={(e) => setNewCust({ ...newCust, reg: e.target.value })} placeholder="e.g. AB12 CDE" />
            </div>
            <div>
              <label style={labelStyle}>Tyre size</label>
              <input style={inputStyle} value={newCust.tyreSize} onChange={(e) => setNewCust({ ...newCust, tyreSize: e.target.value })} placeholder="e.g. 205/55 R16" />
            </div>
            <div>
              <label style={labelStyle}>Make</label>
              <input style={inputStyle} value={newCust.make} onChange={(e) => setNewCust({ ...newCust, make: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Model</label>
              <input style={inputStyle} value={newCust.model} onChange={(e) => setNewCust({ ...newCust, model: e.target.value })} />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
            <button onClick={() => setShowAddCustomer(false)} style={{ ...primaryButton(), background: "#fff", color: C.text, border: `1px solid ${C.border}` }}>
              Cancel
            </button>
            <button onClick={saveCustomer} disabled={!newCust.name.trim()} style={primaryButton({ opacity: newCust.name.trim() ? 1 : 0.5 })}>
              Save customer
            </button>
          </div>
        </Modal>
      )}

      {/* ---------- Add vehicle modal ---------- */}
      {showAddVehicle && selected && (
        <Modal title={`Add vehicle for ${selected.name}`} onClose={() => setShowAddVehicle(false)}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>Registration *</label>
              <input style={inputStyle} value={newVeh.reg} onChange={(e) => setNewVeh({ ...newVeh, reg: e.target.value })} placeholder="e.g. AB12 CDE" />
            </div>
            <div>
              <label style={labelStyle}>Year</label>
              <input style={inputStyle} type="number" value={newVeh.year} onChange={(e) => setNewVeh({ ...newVeh, year: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Make</label>
              <input style={inputStyle} value={newVeh.make} onChange={(e) => setNewVeh({ ...newVeh, make: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Model</label>
              <input style={inputStyle} value={newVeh.model} onChange={(e) => setNewVeh({ ...newVeh, model: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Tyre size</label>
              <input style={inputStyle} value={newVeh.tyreSize} onChange={(e) => setNewVeh({ ...newVeh, tyreSize: e.target.value })} placeholder="e.g. 205/55 R16" />
            </div>
            <div>
              <label style={labelStyle}>Mileage</label>
              <input style={inputStyle} type="number" value={newVeh.mileage} onChange={(e) => setNewVeh({ ...newVeh, mileage: e.target.value })} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>MOT due date</label>
              <input style={inputStyle} type="date" value={newVeh.motDue} onChange={(e) => setNewVeh({ ...newVeh, motDue: e.target.value })} />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
            <button onClick={() => setShowAddVehicle(false)} style={{ ...primaryButton(), background: "#fff", color: C.text, border: `1px solid ${C.border}` }}>
              Cancel
            </button>
            <button onClick={saveVehicle} disabled={!newVeh.reg.trim()} style={primaryButton({ background: C.teal, opacity: newVeh.reg.trim() ? 1 : 0.5 })}>
              Save vehicle
            </button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
