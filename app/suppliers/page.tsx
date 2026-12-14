"use client";

/*
  PitFlow: Suppliers (opens at /suppliers). Managers and the super admin.
  The supplier database, with every purchase invoice linked to its supplier.
  DEMO DATA ONLY in the preview.
*/

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/brand";
import { Card, CountUp, Empty, Modal, PageHead, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Purchase, Supplier, daysUntil, fmtDate, money, uid } from "@/lib/data";
import { fileName, purchasePdf, savePdf } from "@/lib/pdf";

const net = (p: Purchase) => p.lines.reduce((a, l) => a + l.qty * l.cost, 0);

export default function SuppliersPage() {
  const { can } = useAuth();
  if (!can.purchases) return <Card><Empty icon="alert" title="Suppliers are for managers">Ask your super admin if you need access.</Empty></Card>;
  return <Suppliers />;
}

function Suppliers() {
  const { db, saveSupplier } = useStore();
  const { shopName } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [selected, setSelected] = useState<string | null>(db.suppliers[0]?.id ?? null);

  const of = (s: Supplier) => db.purchases.filter((p) => p.supplierId === s.id || (!p.supplierId && p.supplier === s.name));
  const recent = db.purchases.filter((p) => daysUntil(p.date) > -90);
  const sel = db.suppliers.find((s) => s.id === selected);

  return (
    <>
      <PageHead title="Suppliers" sub="Everyone you buy tyres from, with every invoice linked to them.">
        <button className="btn primary" onClick={() => setEditing({ id: uid("su"), name: "", contact: "", phone: "", email: "", accountNo: "", notes: "" })}>
          <Icon name="plus" /> Add supplier
        </button>
      </PageHead>

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Suppliers</span>
          <div className="value"><CountUp value={db.suppliers.length} /></div>
          <div className="small muted">On file</div>
        </Card>
        <Card className="kpi">
          <span className="label">Bought in 90 days</span>
          <div className="value"><CountUp value={recent.reduce((a, p) => a + net(p), 0)} format={(n) => money(n)} /></div>
          <div className="small muted">Ex VAT, {recent.length} invoices</div>
        </Card>
      </div>

      <div className="split">
        <Card className="rise" style={{ padding: 0 }}>
          {db.suppliers.length === 0 && <Empty icon="truck" title="No suppliers yet">Add the wholesalers you buy from.</Empty>}
          {db.suppliers.map((s) => {
            const ps = of(s);
            const spend = ps.filter((p) => daysUntil(p.date) > -90).reduce((a, p) => a + net(p), 0);
            return (
              <button key={s.id} className={`list-item ${selected === s.id ? "active" : ""}`} onClick={() => setSelected(s.id)} style={{ width: "100%", textAlign: "left", border: 0, background: selected === s.id ? "var(--hover)" : "transparent", padding: "14px 16px", borderBottom: "1px solid var(--border)", margin: 0, borderRadius: 0 }}>
                <span className="badge t-purple" style={{ padding: 8, borderRadius: 10 }}><Icon name="truck" size={16} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{s.name}</b>
                  <div className="small muted">{[s.contact, s.phone].filter(Boolean).join(" · ") || "No contact details yet"}</div>
                </span>
                <span style={{ textAlign: "right" }}>
                  <b className="num">{money(spend)}</b>
                  <div className="small muted">{ps.length} invoices</div>
                </span>
              </button>
            );
          })}
        </Card>

        <div className="sticky">
          {sel ? (
            <Card className="rise">
              <div className="card-head">
                <div>
                  <h2>{sel.name}</h2>
                  {sel.accountNo && <span className="sub">Our account no. {sel.accountNo}</span>}
                </div>
                <button className="btn sm" onClick={() => setEditing(sel)}>Edit</button>
              </div>
              <div className="grid small" style={{ gap: 6 }}>
                {sel.contact && <span className="row" style={{ gap: 6 }}><Icon name="user" size={14} /> {sel.contact}</span>}
                {sel.phone && <a className="row" style={{ gap: 6 }} href={`tel:${sel.phone.replace(/\s/g, "")}`}><Icon name="phone" size={14} /> {sel.phone}</a>}
                {sel.email && <a className="row" style={{ gap: 6 }} href={`mailto:${sel.email}`}><Icon name="mail" size={14} /> {sel.email}</a>}
                {sel.notes && <p className="muted" style={{ margin: "6px 0 0" }}>{sel.notes}</p>}
              </div>
              <div className="divider" />
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                <b className="small">Purchase invoices</b>
                <Link href="/purchases" className="small">Book one in</Link>
              </div>
              {of(sel).length === 0 && <div className="small muted">No invoices from this supplier yet.</div>}
              {of(sel).map((p) => (
                <div key={p.id} className="row" style={{ padding: "9px 0", borderTop: "1px solid var(--border)" }}>
                  <div style={{ flex: 1 }}>
                    <b className="num small">{p.ref}</b>
                    <div className="small muted">{fmtDate(p.date, { day: "numeric", month: "short", year: "numeric" })} · {p.lines.reduce((a, l) => a + l.qty, 0)} tyres</div>
                  </div>
                  <b className="num small">{money(net(p), 2)}</b>
                  <button
                    className="btn sm icon"
                    aria-label={`Download ${p.ref} as PDF`}
                    title="Download PDF"
                    onClick={async () => {
                      try {
                        savePdf(await purchasePdf(p, db, shopName), fileName("Purchase", p.ref));
                      } catch {
                        toast("Could not make the PDF", "alert");
                      }
                    }}
                  >
                    <Icon name="download" size={15} />
                  </button>
                </div>
              ))}
            </Card>
          ) : (
            <Card><Empty icon="truck" title="Pick a supplier" /></Card>
          )}
        </div>
      </div>

      {editing && (
        <EditSupplier
          s={editing}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            if (db.suppliers.some((x) => x.id !== s.id && x.name.toLowerCase() === s.name.toLowerCase())) {
              toast(`${s.name} is already on file`, "alert");
              return;
            }
            saveSupplier(s);
            setSelected(s.id);
            setEditing(null);
            toast(`${s.name} saved`);
          }}
        />
      )}
    </>
  );
}

function EditSupplier({ s, onClose, onSave }: { s: Supplier; onClose: () => void; onSave: (s: Supplier) => void }) {
  const [f, setF] = useState<Supplier>(s);
  const field = (k: keyof Supplier, label: string, full = false) => (
    <div className={`field ${full ? "full" : ""}`}>
      <label htmlFor={`su-${k}`}>{label}</label>
      <input id={`su-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <Modal title={s.name ? `Edit ${s.name}` : "Add supplier"} onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (f.name.trim()) onSave({ ...f, name: f.name.trim() });
        }}
      >
        <div className="form-grid">
          {field("name", "Supplier name", true)}
          {field("contact", "Contact name")}
          {field("phone", "Phone")}
          {field("email", "Email")}
          {field("accountNo", "Your account number with them")}
          {field("notes", "Notes", true)}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!f.name.trim()}>Save supplier</button>
        </div>
      </form>
    </Modal>
  );
}
