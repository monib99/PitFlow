"use client";

/*
  PitFlow: Vehicles (opens at /vehicles)
  DEMO DATA ONLY. Registrations and owners are made up.
*/

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, Drawer, Empty, Modal, PageHead, Plate, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useQuery } from "@/lib/query";
import { Vehicle, daysFromToday, daysUntil, fmtDate, motState, treadTone, uid } from "@/lib/data";

type Filter = "All" | "MOT due" | "Low tread" | "Vans";
const POS = ["Front left", "Front right", "Rear left", "Rear right"];

export default function VehiclesPage() {
  const { db, addVehicle } = useStore();
  const toast = useToast();
  const query = useQuery();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const id = query.get("id");
    if (id) setOpen(id);
  }, [query]);

  const owner = (id: string) => db.customers.find((c) => c.id === id);
  const lowTread = (v: Vehicle) => Math.min(...v.tread) < 3;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s/g, "");
    return db.vehicles
      .filter((v) => {
        if (filter === "MOT due" && daysUntil(v.motDue) > 30) return false;
        if (filter === "Low tread" && !lowTread(v)) return false;
        if (filter === "Vans" && !v.tyreSize.endsWith("C")) return false;
        if (!q) return true;
        const o = db.customers.find((c) => c.id === v.customerId);
        return (v.reg + v.make + v.model + v.tyreSize + (o?.name ?? "")).toLowerCase().replace(/\s/g, "").includes(q);
      })
      .sort((a, b) => daysUntil(a.motDue) - daysUntil(b.motDue));
  }, [db, search, filter]);

  const counts: Record<Filter, number> = {
    All: db.vehicles.length,
    "MOT due": db.vehicles.filter((v) => daysUntil(v.motDue) <= 30).length,
    "Low tread": db.vehicles.filter(lowTread).length,
    Vans: db.vehicles.filter((v) => v.tyreSize.endsWith("C")).length,
  };
  const v = db.vehicles.find((x) => x.id === open);

  return (
    <>
      <PageHead title="Vehicles" sub="Every car and van you look after, sorted by what needs attention first.">
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Add vehicle
        </button>
      </PageHead>

      <div className="row wrap rise" style={{ marginBottom: 16, gap: 10 }}>
        <div className="input-icon" style={{ flex: "1 1 260px", maxWidth: 380 }}>
          <Icon name="search" />
          <input className="input" placeholder="Search reg, make, tyre size or owner" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {(Object.keys(counts) as Filter[]).map((f) => (
            <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
              {f} <span className="n">{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 && <Card><Empty icon="car" title="No vehicles match">Try another registration or filter.</Empty></Card>}
      <div className="grid stagger" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))" }}>
        {list.map((x) => {
          const m = motState(x.motDue);
          const minT = Math.min(...x.tread);
          return (
            <Card key={x.id} lift onClick={() => setOpen(x.id)} style={{ cursor: "pointer" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <Plate reg={x.reg} />
                <Badge tone={m.tone} dot>{m.label}</Badge>
              </div>
              <div style={{ marginTop: 14, fontFamily: "var(--display)", fontWeight: 750, fontSize: 17 }}>
                {x.make} {x.model}
              </div>
              <div className="small muted">
                {x.year} · {x.mileage.toLocaleString("en-GB")} miles · {owner(x.customerId)?.name}
              </div>
              <div className="row" style={{ marginTop: 14, gap: 6 }}>
                {x.tread.map((t, i) => (
                  <div key={i} style={{ flex: 1 }} title={`${POS[i]}: ${t}mm`}>
                    <div className="meter" style={{ height: 6 }}>
                      <i style={{ width: `${Math.min(100, (t / 8) * 100)}%`, background: `var(--${treadTone(t) === "teal" ? "teal" : treadTone(t) === "amber" ? "amber" : "red"})` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="row small" style={{ justifyContent: "space-between", marginTop: 8 }}>
                <span className="muted">{x.tyreSize}</span>
                <span style={{ fontWeight: 700, color: `var(--${treadTone(minT)}-ink)` }}>Lowest tread {minT}mm</span>
              </div>
            </Card>
          );
        })}
      </div>

      {v && (
        <Drawer onClose={() => setOpen(null)} label={`Vehicle ${v.reg}`}>
          <VehicleDetail v={v} ownerName={owner(v.customerId)?.name ?? ""} onClose={() => setOpen(null)} />
        </Drawer>
      )}
      {adding && (
        <AddVehicle
          onClose={() => setAdding(false)}
          onSave={(nv) => {
            addVehicle(nv);
            setAdding(false);
            toast(`${nv.reg} added`);
          }}
        />
      )}
    </>
  );
}

function VehicleDetail({ v, ownerName, onClose }: { v: Vehicle; ownerName: string; onClose: () => void }) {
  const { db } = useStore();
  const m = motState(v.motDue);
  const history = db.bookings.filter((b) => b.vehicleId === v.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const needs = v.tread.map((t, i) => ({ t, i })).filter((x) => x.t < 3);
  return (
    <div>
      <div style={{ padding: 22, background: "linear-gradient(160deg, var(--purple-soft), transparent 80%)" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Plate reg={v.reg} size="lg" />
          <button className="btn ghost icon" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <h2 style={{ fontSize: 24, marginTop: 16 }}>
          {v.make} {v.model}
        </h2>
        <div className="muted">
          {v.year} · {v.mileage.toLocaleString("en-GB")} miles · owned by{" "}
          <Link href={`/customers?id=${v.customerId}`} style={{ color: "var(--purple-ink)", fontWeight: 650 }}>
            {ownerName}
          </Link>
        </div>
        <div className="row wrap" style={{ marginTop: 14 }}>
          <Badge tone={m.tone} dot>{m.label}</Badge>
          <Badge tone="grey">{v.tyreSize}</Badge>
          <Badge tone="grey">Last visit {fmtDate(v.lastVisit, { day: "numeric", month: "short" })}</Badge>
        </div>
      </div>
      <div style={{ padding: 22 }}>
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Tread depth</h3>
        <div className="car-top">
          {v.tread.map((t, i) => {
            const tone = treadTone(t);
            return (
              <div key={i} className="tyre" style={{ flexDirection: i % 2 ? "row-reverse" : "row", textAlign: i % 2 ? "right" : "left" }}>
                <span className="t" style={{ boxShadow: `0 0 0 3px var(--${tone === "teal" ? "teal" : tone === "amber" ? "amber" : "red"})` }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: `var(--${tone}-ink)` }}>{t}mm</div>
                  <div className="small muted">{POS[i]}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="small muted" style={{ marginTop: 8 }}>
          UK legal minimum is 1.6mm. PitFlow flags anything under 3mm.
        </div>
        {needs.length > 0 && (
          <div className="card ai" style={{ marginTop: 16, padding: 14, boxShadow: "none" }}>
            <div className="ai-tag">
              <Icon name="sparkles" size={12} /> Suggestion
            </div>
            <div style={{ margin: "8px 0 12px", fontWeight: 600 }}>
              {needs.length === 1 ? "1 tyre is" : `${needs.length} tyres are`} below 3mm. Quote {needs.length >= 3 ? "a full set" : needs.length === 2 ? "a pair" : "a replacement"} in {v.tyreSize}?
            </div>
            <Link href={`/quotes?new=1&vehicle=${v.id}&qty=${needs.length >= 3 ? 4 : 2}`} className="btn sm primary">
              <Icon name="quote" size={14} /> Build quote
            </Link>
          </div>
        )}
        <div className="divider" />
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>Workshop visits</h3>
        {history.length === 0 && <div className="small muted">No bookings on file.</div>}
        {history.map((b) => (
          <div key={b.id} className="row small" style={{ padding: "9px 0", borderTop: "1px solid var(--border)" }}>
            <span className="num" style={{ width: 90, fontWeight: 650 }}>{fmtDate(b.date, { day: "numeric", month: "short" })}</span>
            <span style={{ flex: 1 }}>{b.service}</span>
            <Badge tone={b.status === "Done" ? "teal" : "grey"}>{b.status}</Badge>
          </div>
        ))}
        <div className="row wrap" style={{ marginTop: 18 }}>
          <Link href={`/bookings?new=1&vehicle=${v.id}`} className="btn">
            <Icon name="calendar" size={15} /> Book in
          </Link>
          <Link href={`/quotes?new=1&vehicle=${v.id}`} className="btn primary">
            <Icon name="quote" size={15} /> New quote
          </Link>
        </div>
      </div>
    </div>
  );
}

function AddVehicle({ onClose, onSave }: { onClose: () => void; onSave: (v: Vehicle) => void }) {
  const { db } = useStore();
  const [f, setF] = useState({ customerId: db.customers[0]?.id ?? "", reg: "", make: "", model: "", year: String(new Date().getFullYear() - 3), tyreSize: "", mileage: "", motDue: daysFromToday(180) });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const valid = f.reg.trim().length >= 2 && f.customerId;
  return (
    <Modal title="Add vehicle" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSave({ id: uid("v"), customerId: f.customerId, reg: f.reg.toUpperCase().trim(), make: f.make, model: f.model, year: Number(f.year) || 2020, tyreSize: f.tyreSize, mileage: Number(f.mileage) || 0, motDue: f.motDue, lastVisit: daysFromToday(0), tread: [8, 8, 8, 8] });
        }}
      >
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="vo">Owner</label>
            <select id="vo" className="input" value={f.customerId} onChange={set("customerId")}>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="vr">Registration</label>
            <input id="vr" className="input" autoFocus value={f.reg} onChange={set("reg")} placeholder="AB12 CDE" style={{ textTransform: "uppercase" }} />
          </div>
          <div className="field">
            <label htmlFor="vt">Tyre size</label>
            <input id="vt" className="input" value={f.tyreSize} onChange={set("tyreSize")} placeholder="205/55 R16" />
          </div>
          <div className="field">
            <label htmlFor="vm">Make</label>
            <input id="vm" className="input" value={f.make} onChange={set("make")} />
          </div>
          <div className="field">
            <label htmlFor="vmo">Model</label>
            <input id="vmo" className="input" value={f.model} onChange={set("model")} />
          </div>
          <div className="field">
            <label htmlFor="vy">Year</label>
            <input id="vy" className="input" inputMode="numeric" value={f.year} onChange={set("year")} />
          </div>
          <div className="field">
            <label htmlFor="vmi">Mileage</label>
            <input id="vmi" className="input" inputMode="numeric" value={f.mileage} onChange={set("mileage")} />
          </div>
          <div className="field full">
            <label htmlFor="vmot">MOT due</label>
            <input id="vmot" className="input" type="date" value={f.motDue} onChange={set("motDue")} />
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Save vehicle</button>
        </div>
      </form>
    </Modal>
  );
}
