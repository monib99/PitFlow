"use client";

/* Add a customer (and optionally their first vehicle). Used on Customers and inside a quote. */

import { useState } from "react";
import { Modal } from "./ui";
import { Customer, CustomerType, Vehicle, daysFromToday, uid } from "@/lib/data";

export function AddCustomer({ onClose, onSave }: { onClose: () => void; onSave: (c: Customer, v?: Vehicle) => void }) {
  const [f, setF] = useState({ name: "", type: "Private" as CustomerType, phone: "", email: "", town: "", notes: "", reg: "", make: "", model: "", tyreSize: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const valid = f.name.trim().length > 1;
  return (
    <Modal title="Add customer" onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const c: Customer = { id: uid("c"), name: f.name.trim(), type: f.type, phone: f.phone, email: f.email, town: f.town, notes: f.notes, since: daysFromToday(0) };
          const v: Vehicle | undefined = f.reg.trim()
            ? { id: uid("v"), customerId: c.id, reg: f.reg.toUpperCase().trim(), make: f.make, model: f.model, year: new Date().getFullYear(), tyreSize: f.tyreSize, mileage: 0, motDue: daysFromToday(365), lastVisit: daysFromToday(0), tread: [8, 8, 8, 8] }
            : undefined;
          onSave(c, v);
        }}
      >
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="cn">Name</label>
            <input id="cn" className="input" autoFocus value={f.name} onChange={set("name")} placeholder="e.g. Alex Morgan" />
          </div>
          <div className="field">
            <label htmlFor="ct">Type</label>
            <select id="ct" className="input" value={f.type} onChange={set("type")}>
              <option>Private</option>
              <option>Business</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="cp">Phone</label>
            <input id="cp" className="input" value={f.phone} onChange={set("phone")} />
          </div>
          <div className="field">
            <label htmlFor="ce">Email</label>
            <input id="ce" className="input" type="email" value={f.email} onChange={set("email")} />
          </div>
          <div className="field">
            <label htmlFor="cto">Town</label>
            <input id="cto" className="input" value={f.town} onChange={set("town")} />
          </div>
          <div className="field full">
            <label htmlFor="cno">Notes</label>
            <textarea id="cno" className="input" value={f.notes} onChange={set("notes")} />
          </div>
          <div className="full small muted" style={{ fontWeight: 650, marginTop: 4 }}>First vehicle (optional)</div>
          <div className="field">
            <label htmlFor="cr">Registration</label>
            <input id="cr" className="input" value={f.reg} onChange={set("reg")} placeholder="AB12 CDE" style={{ textTransform: "uppercase" }} />
          </div>
          <div className="field">
            <label htmlFor="cs">Tyre size</label>
            <input id="cs" className="input" value={f.tyreSize} onChange={set("tyreSize")} placeholder="205/55 R16" />
          </div>
          <div className="field">
            <label htmlFor="cm">Make</label>
            <input id="cm" className="input" value={f.make} onChange={set("make")} />
          </div>
          <div className="field">
            <label htmlFor="cmo">Model</label>
            <input id="cmo" className="input" value={f.model} onChange={set("model")} />
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Save customer</button>
        </div>
      </form>
    </Modal>
  );
}
