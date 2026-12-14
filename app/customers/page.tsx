"use client";

/*
  PitFlow: Customers (opens at /customers)
  DEMO DATA ONLY. Customers you add are saved in this browser, nowhere else.
*/

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Avatar, Badge, Card, CountUp, Empty, PageHead, Plate, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useQuery } from "@/lib/query";
import { AddCustomer } from "@/components/AddCustomer";
import { Customer, Vehicle, daysUntil, fmtDate, initials, money, motState, quoteTotals } from "@/lib/data";

type Filter = "All" | "Private" | "Business" | "MOT due";

export default function CustomersPage() {
  const { db, addCustomer } = useStore();
  const toast = useToast();
  const query = useQuery();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [selected, setSelected] = useState<string>(db.customers[0]?.id ?? "");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const id = query.get("id");
    if (id) setSelected(id);
    if (query.get("new")) setAdding(true);
  }, [query]);

  const vehiclesOf = (id: string) => db.vehicles.filter((v) => v.customerId === id);
  const spend = (id: string) => db.quotes.filter((q) => q.customerId === id && q.status === "Won").reduce((s, q) => s + quoteTotals(q).total, 0);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s/g, "");
    return db.customers.filter((c) => {
      const vs = db.vehicles.filter((v) => v.customerId === c.id);
      if (filter === "Private" && c.type !== "Private") return false;
      if (filter === "Business" && c.type !== "Business") return false;
      if (filter === "MOT due" && !vs.some((v) => daysUntil(v.motDue) <= 30)) return false;
      if (!q) return true;
      return [c.name, c.phone, c.email, c.town, ...vs.map((v) => v.reg + v.make + v.model)].join(" ").toLowerCase().replace(/\s/g, "").includes(q);
    });
  }, [db, search, filter]);

  const counts: Record<Filter, number> = {
    All: db.customers.length,
    Private: db.customers.filter((c) => c.type === "Private").length,
    Business: db.customers.filter((c) => c.type === "Business").length,
    "MOT due": db.customers.filter((c) => vehiclesOf(c.id).some((v) => daysUntil(v.motDue) <= 30)).length,
  };

  const c = db.customers.find((x) => x.id === selected);
  const businessCount = counts.Business;
  const motSoon = db.vehicles.filter((v) => daysUntil(v.motDue) <= 30).length;

  return (
    <>
      <PageHead title="Customers" sub="Everyone you look after, their vehicles and their quotes in one place.">
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Add customer
        </button>
      </PageHead>

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Customers</span>
          <div className="value"><CountUp value={db.customers.length} /></div>
          <div className="small muted">{businessCount} business accounts</div>
        </Card>
        <Card className="kpi">
          <span className="label">Vehicles on file</span>
          <div className="value"><CountUp value={db.vehicles.length} /></div>
          <div className="small muted">Linked to customers</div>
        </Card>
        <Card className="kpi">
          <span className="label">MOT due in 30 days</span>
          <div className="value" style={{ color: motSoon ? "var(--amber-ink)" : undefined }}><CountUp value={motSoon} /></div>
          <div className="small muted">Good reasons to get in touch</div>
        </Card>
      </div>

      <div className="split">
        <Card className="rise" style={{ padding: 16 }}>
          <div className="input-icon" style={{ marginBottom: 12 }}>
            <Icon name="search" />
            <input className="input" placeholder="Search name, phone, town or reg" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="row wrap" style={{ marginBottom: 10, gap: 6 }}>
            {(Object.keys(counts) as Filter[]).map((f) => (
              <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
                {f} <span className="n">{counts[f]}</span>
              </button>
            ))}
          </div>
          {list.length === 0 && <Empty title="No customers match">Try a different name, phone number or registration.</Empty>}
          <div className="stagger">
            {list.map((x) => {
              const vs = vehiclesOf(x.id);
              const urgent = vs.find((v) => daysUntil(v.motDue) <= 30);
              return (
                <button key={x.id} className={`list-item ${x.id === selected ? "sel" : ""}`} onClick={() => setSelected(x.id)}>
                  <Avatar name={x.name} text={initials(x.name)} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.name}</b>
                      {x.type === "Business" && <Badge tone="purple">Business</Badge>}
                    </div>
                    <div className="small muted">
                      {x.town} · {vs.length} vehicle{vs.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  {urgent && <Badge tone={motState(urgent.motDue).tone} dot>{motState(urgent.motDue).label}</Badge>}
                  <Icon name="chevronRight" size={16} />
                </button>
              );
            })}
          </div>
        </Card>

        <div className="sticky">{c ? <Detail key={c.id} c={c} vehicles={vehiclesOf(c.id)} spend={spend(c.id)} /> : <Card><Empty icon="user" title="Pick a customer" /></Card>}</div>
      </div>

      {adding && (
        <AddCustomer
          onClose={() => setAdding(false)}
          onSave={(cust, v) => {
            addCustomer(cust, v);
            setSelected(cust.id);
            setAdding(false);
            toast(`${cust.name} added`);
          }}
        />
      )}
    </>
  );
}

function Detail({ c, vehicles, spend }: { c: Customer; vehicles: Vehicle[]; spend: number }) {
  const { db } = useStore();
  const quotes = db.quotes.filter((q) => q.customerId === c.id);
  return (
    <Card className="rise" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: 20, background: "linear-gradient(135deg, var(--purple-soft), transparent 70%)" }}>
        <div className="row" style={{ gap: 14 }}>
          <Avatar name={c.name} text={initials(c.name)} size={54} />
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 21 }}>{c.name}</h2>
            <div className="small muted">
              {c.type} customer since {fmtDate(c.since, { month: "long", year: "numeric" })}
            </div>
          </div>
        </div>
        <div className="row wrap" style={{ marginTop: 16, gap: 8 }}>
          <Link href={`/quotes?new=1&customer=${c.id}`} className="btn sm primary">
            <Icon name="quote" size={14} /> New quote
          </Link>
          <Link href={`/bookings?new=1&customer=${c.id}`} className="btn sm">
            <Icon name="calendar" size={14} /> Book in
          </Link>
        </div>
      </div>
      <div style={{ padding: 20 }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10, marginBottom: 16 }}>
          <Mini label="Won work" value={money(spend)} />
          <Mini label="Vehicles" value={String(vehicles.length)} />
          <Mini label="Open quotes" value={String(quotes.filter((q) => ["Draft", "Sent", "Follow-up"].includes(q.status)).length)} />
        </div>
        <div className="grid small" style={{ gap: 8 }}>
          <div className="row"><Icon name="phone" size={15} /> <span className="num">{c.phone}</span></div>
          <div className="row"><Icon name="mail" size={15} /> {c.email}</div>
          <div className="row"><Icon name="pin" size={15} /> {c.town}</div>
        </div>
        {c.notes && (
          <div className="small" style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "var(--amber-soft)", color: "var(--amber-ink)" }}>
            {c.notes}
          </div>
        )}
        <div className="divider" />
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Vehicles</h3>
        {vehicles.length === 0 && <div className="small muted">No vehicles yet.</div>}
        <div className="grid" style={{ gap: 8 }}>
          {vehicles.map((v) => {
            const m = motState(v.motDue);
            return (
              <Link key={v.id} href={`/vehicles?id=${v.id}`} className="list-item" style={{ margin: 0, width: "100%", border: "1px solid var(--border)" }}>
                <Plate reg={v.reg} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{v.make} {v.model}</div>
                  <div className="small muted">{v.tyreSize}</div>
                </div>
                <Badge tone={m.tone} dot>{m.label}</Badge>
              </Link>
            );
          })}
        </div>
        {quotes.length > 0 && (
          <>
            <div className="divider" />
            <h3 style={{ fontSize: 14, marginBottom: 6 }}>Quotes</h3>
            {quotes.map((q) => (
              <Link key={q.id} href={`/quotes?id=${q.id}`} className="list-item" style={{ margin: 0, width: "100%" }}>
                <b className="num">{q.number}</b>
                <span className="small muted" style={{ flex: 1 }}>{fmtDate(q.created)}</span>
                <Badge tone={q.status === "Won" ? "teal" : q.status === "Lost" ? "red" : q.status === "Follow-up" ? "amber" : "purple"}>{q.status}</Badge>
                <b className="num">{money(quoteTotals(q).total)}</b>
              </Link>
            ))}
          </>
        )}
      </div>
    </Card>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: 12, borderRadius: 12, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
      <div className="small muted">{label}</div>
      <div className="num" style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 18 }}>{value}</div>
    </div>
  );
}
