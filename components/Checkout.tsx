"use client";

/*
  Turn a quote into a completed sale: choose how the customer paid, check the
  stock, then PitFlow raises the invoice and takes the tyres out of stock.
*/

import { useState } from "react";
import { Icon } from "./brand";
import { Modal, Segmented, useToast } from "./ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { PAY_METHODS, PayMethod, Quote, Sale, daysFromToday, money, nextInvoiceNumber, nowMinutes, saleTotals, sellers, uid } from "@/lib/data";

export function Checkout({ quote, onClose, onDone }: { quote: Quote; onClose: () => void; onDone: (saleId: string) => void }) {
  const { db, completeSale } = useStore();
  const { profile, can, isDemo } = useAuth();
  const toast = useToast();
  const [pay, setPay] = useState<PayMethod>("Card");
  const me = profile.full_name || profile.email || "Team member";
  const [staff, setStaff] = useState(me);
  const c = db.customers.find((x) => x.id === quote.customerId);
  const v = db.vehicles.find((x) => x.id === quote.vehicleId);
  const t = saleTotals(quote);
  const number = nextInvoiceNumber(db.sales);
  const already = db.sales.find((s) => s.quoteId === quote.id && (s.status ?? "Completed") === "Completed");
  const short = quote.lines
    .filter((l) => l.stockId)
    .map((l) => ({ l, st: db.stock.find((s) => s.id === l.stockId) }))
    .filter(({ l, st }) => !st || st.qty < l.qty);

  function confirm() {
    if (already || short.length) return;
    const sale: Sale = {
      id: uid("sa"),
      number,
      date: daysFromToday(0),
      time: nowMinutes(),
      customerId: quote.customerId,
      reg: v?.reg,
      lines: quote.lines.map((l) => ({ ...l, id: uid("l") })),
      discount: quote.discount,
      pay,
      staff,
      quoteId: quote.id,
    };
    completeSale(sale);
    toast(`${number} raised from ${quote.number}. Stock updated.`, "pound");
    onDone(sale.id);
  }

  return (
    <Modal title={`Convert ${quote.number} into a sale`} onClose={onClose}>
      <div className="grid" style={{ gap: 14 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <b>{c?.name ?? "Customer"}</b>
            <div className="small muted">{v ? [v.reg, `${v.make} ${v.model}`.trim()].filter(Boolean).join(" · ") : "No vehicle"}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="small muted">Total inc VAT</div>
            <b className="num" style={{ fontSize: 22 }}>{money(t.total, 2)}</b>
          </div>
        </div>
        {quote.lines.map((l) => (
          <div key={l.id} className="qline small">
            <b>{l.label}</b>
            <span className="muted num">{l.qty} × {money(l.unit, 2)}</span>
            <b className="num">{money(l.qty * l.unit, 2)}</b>
          </div>
        ))}
        {quote.discount > 0 && <div className="small muted">Includes the quote’s {quote.discount}% discount.</div>}

        <div className="field">
          <label>How did they pay?</label>
          <Segmented value={pay} options={PAY_METHODS} onChange={setPay} />
        </div>
        <div className="field">
          <label htmlFor="co-staff">Sold by</label>
          <select id="co-staff" className="input" value={staff} onChange={(e) => setStaff(e.target.value)}>
            {sellers(me, db.employees, isDemo).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        {already && (
          <div className="small" style={{ padding: 10, borderRadius: 10, background: "var(--amber-soft)", color: "var(--amber-ink)", fontWeight: 600 }}>
            This quote is already invoice {already.number}. It can’t be sold twice.
          </div>
        )}
        {short.map(({ l, st }) => (
          <div key={l.id} className="small" style={{ padding: 10, borderRadius: 10, background: "var(--red-soft)", color: "var(--red-ink)", fontWeight: 600 }}>
            Not enough stock: {l.label} needs {l.qty}, you have {st?.qty ?? 0}. Book in a purchase first, or edit the quote.
          </div>
        ))}

        <div className="small muted">
          When you confirm, PitFlow raises invoice <b className="num">{number}</b>, takes the tyres out of stock and logs who did it.
          {can.profit ? ` Profit on this job: ${money(t.margin, 2)}.` : ""}
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!!already || short.length > 0} onClick={confirm}>
            <Icon name="check" size={15} /> Complete sale and raise invoice
          </button>
        </div>
      </div>
    </Modal>
  );
}
