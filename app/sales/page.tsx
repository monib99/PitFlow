"use client";

/*
  PitFlow: Sales and invoices (opens at /sales)
  Every sale becomes an invoice and shows its gross profit. Prices ex VAT,
  VAT added at 20%. DEMO DATA ONLY.
*/

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, CountUp, Empty, Modal, PageHead, Plate, Segmented, Stepper, Toggle, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/query";
import { Business, LOW_MARGIN, PAY_METHODS, PayMethod, QuoteLine, SERVICES, Sale, SaleStatus, daysFromToday, daysUntil, fmtDate, fmtTime, liveSales, money, nextInvoiceNumber, nowMinutes, payLabel, saleTotals, sellers, uid } from "@/lib/data";
import { business, emailInvoice, fileName, invoiceEmail, invoicePdf, savePdf } from "@/lib/pdf";

const STATUS_TONE: Record<SaleStatus, "teal" | "red" | "amber"> = { Completed: "teal", Refunded: "red", Cancelled: "amber" };

type Range = "Today" | "7 days" | "All";

export default function SalesPage() {
  const { db } = useStore();
  const { can } = useAuth();
  const query = useQuery();
  const [range, setRange] = useState<Range>("Today");
  const [adding, setAdding] = useState(false);
  const [invoice, setInvoice] = useState<string | null>(null);
  const [details, setDetails] = useState(false);

  useEffect(() => {
    if (query.get("new")) setAdding(true);
    const id = query.get("id");
    if (id) setInvoice(id);
  }, [query]);

  const list = useMemo(
    () =>
      db.sales
        .filter((s) => (range === "Today" ? s.date === daysFromToday(0) : range === "7 days" ? daysUntil(s.date) > -7 : true))
        .sort((a, b) => (a.date === b.date ? b.time - a.time : a.date < b.date ? 1 : -1)),
    [db.sales, range],
  );
  const sum = liveSales(list).reduce(
    (a, s) => {
      const t = saleTotals(s);
      return { total: a.total + t.total, net: a.net + t.net, profit: a.profit + t.margin, low: a.low + (t.marginPct < LOW_MARGIN ? 1 : 0) };
    },
    { total: 0, net: 0, profit: 0, low: 0 },
  );
  const cust = (id?: string) => (id ? db.customers.find((c) => c.id === id)?.name : undefined);
  const open = db.sales.find((s) => s.id === invoice);

  return (
    <>
      <PageHead title="Sales and invoices" sub="Record a sale in seconds. PitFlow raises the invoice and works out the profit for you.">
        <Segmented value={range} options={["Today", "7 days", "All"]} onChange={setRange} />
        {can.delete && (
          <button className="btn" onClick={() => setDetails(true)}>
            <Icon name="building" /> Invoice details
          </button>
        )}
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Record a sale
        </button>
      </PageHead>

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Takings, inc VAT</span>
          <div className="value"><CountUp value={sum.total} format={(n) => money(n)} /></div>
          <div className="small muted">{liveSales(list).length} invoices{list.length > liveSales(list).length ? `, ${list.length - liveSales(list).length} refunded or cancelled` : ""}</div>
        </Card>
        {can.profit && <><Card className="kpi">
          <span className="label">Gross profit</span>
          <div className="value" style={{ color: "var(--teal-ink)" }}><CountUp value={sum.profit} format={(n) => money(n)} /></div>
          <div className="small muted">Sale price minus tyre cost, ex VAT</div>
        </Card>
        <Card className="kpi">
          <span className="label">Average margin</span>
          <div className="value"><CountUp value={sum.net ? (sum.profit / sum.net) * 100 : 0} format={(n) => `${Math.round(n)}%`} /></div>
          <div className="small muted">Of the price before VAT</div>
        </Card>
        <Card className="kpi">
          <span className="label">Low-margin sales</span>
          <div className="value" style={{ color: sum.low ? "var(--red-ink)" : undefined }}><CountUp value={sum.low} /></div>
          <div className="small muted">Under {LOW_MARGIN}% margin</div>
        </Card></>}
      </div>

      <Card className="rise" style={{ padding: 0 }}>
        {list.length === 0 ? (
          <Empty icon="pound" title="No sales in this period">Record a sale and it shows up here with its profit.</Empty>
        ) : (
          <div className="scroll" style={{ padding: "6px 4px 8px" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th className="r">Total</th>
                  {can.profit && <th className="r">Profit</th>}
                  <th>Paid</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => {
                  const t = saleTotals(s);
                  const st = s.status ?? "Completed";
                  const low = st === "Completed" && t.marginPct < LOW_MARGIN;
                  const tyre = s.lines.find((l) => l.kind === "tyre");
                  return (
                    <tr key={s.id} onClick={() => setInvoice(s.id)} style={{ cursor: "pointer", opacity: st === "Completed" ? 1 : 0.6 }}>
                      <td>
                        <b className="num">{s.number}</b>
                        <div className="small muted num">
                          {s.date === daysFromToday(0) ? "Today" : fmtDate(s.date, { day: "numeric", month: "short" })} {fmtTime(s.time)}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 650 }}>{cust(s.customerId) ?? "Walk-in"}</div>
                        {s.reg && <div className="small muted">{s.reg}</div>}
                      </td>
                      <td className="small">
                        {tyre ? `${tyre.qty} × ${tyre.label}` : s.lines[0]?.label}
                        <div className="muted">by {s.staff}</div>
                      </td>
                      <td className="r num">
                        <b style={{ textDecoration: st === "Completed" ? undefined : "line-through" }}>{money(t.total, 2)}</b>
                        {st !== "Completed" && <div className="small"><Badge tone={STATUS_TONE[st]}>{st}</Badge></div>}
                      </td>
                      {can.profit && <td className="r num">
                        <b style={{ color: low ? "var(--red-ink)" : "var(--teal-ink)" }}>{money(t.margin, 2)}</b>
                        <div className="small">
                          {low ? <Badge tone="red">{Math.round(t.marginPct)}% low</Badge> : <span className="muted">{Math.round(t.marginPct)}%</span>}
                        </div>
                      </td>}
                      <td><Badge tone={s.pay === "Card" ? "purple" : s.pay === "Cash" ? "teal" : "grey"}>{payLabel(s.pay)}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {adding && (
        <RecordSale
          onClose={() => setAdding(false)}
          onSaved={(id) => {
            setAdding(false);
            setRange("Today");
            setInvoice(id);
          }}
        />
      )}
      {open && <Invoice sale={open} onClose={() => setInvoice(null)} />}
      {details && <BusinessDetails onClose={() => setDetails(false)} />}
    </>
  );
}

function RecordSale({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const { db, completeSale } = useStore();
  const { can, profile, isDemo } = useAuth();
  const toast = useToast();
  const inStock = db.stock.filter((s) => s.qty > 0).sort((a, b) => a.size.localeCompare(b.size));
  const [customerId, setCustomerId] = useState("");
  const [reg, setReg] = useState("");
  const [stockId, setStockId] = useState(inStock[0]?.id ?? "");
  const tyre = db.stock.find((s) => s.id === stockId);
  const [qty, setQty] = useState(2);
  const [price, setPrice] = useState(String(tyre?.price ?? ""));
  const [svc, setSvc] = useState<Record<string, boolean>>({ fit: true, disposal: true });
  const [pay, setPay] = useState<PayMethod>("Card");
  const me = profile.full_name || profile.email || "Team member";
  const staffList = sellers(me, db.employees, isDemo);
  const [staff, setStaff] = useState(me);

  const unit = Number(price) || 0;
  const lines: QuoteLine[] = [];
  if (tyre) lines.push({ id: "t", label: `${tyre.brand} ${tyre.pattern} ${tyre.size}`, qty, unit, kind: "tyre", stockId: tyre.id, cost: tyre.cost });
  SERVICES.forEach((s) => svc[s.key] && lines.push({ id: s.key, label: s.label, qty: s.perTyre ? qty : 1, unit: s.unit, kind: "service" }));
  const t = saleTotals({ lines });
  const tyreMargin = tyre && unit ? ((unit - tyre.cost) / unit) * 100 : 0;
  const number = nextInvoiceNumber(db.sales);

  return (
    <Modal title="Record a sale" onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!tyre || !unit) return;
          const sale: Sale = { id: uid("sa"), number, date: daysFromToday(0), time: nowMinutes(), customerId: customerId || undefined, reg: reg.toUpperCase().trim() || undefined, lines: lines.map((l) => ({ ...l, id: uid("l") })), pay, staff };
          completeSale(sale);
          toast(`${number} raised. Stock updated.`, "pound");
          onSaved(sale.id);
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor="sc">Customer</label>
            <select
              id="sc"
              className="input"
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                const v = db.vehicles.find((x) => x.customerId === e.target.value);
                setReg(v?.reg ?? "");
                const match = v && inStock.find((s) => s.size === v.tyreSize);
                if (match) {
                  setStockId(match.id);
                  setPrice(String(match.price));
                }
              }}
            >
              <option value="">Walk-in customer</option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sr">Registration (optional)</label>
            <input id="sr" className="input" value={reg} onChange={(e) => setReg(e.target.value)} placeholder="AB12 CDE" style={{ textTransform: "uppercase" }} />
          </div>
          <div className="field full">
            <label htmlFor="st">Tyre</label>
            <select
              id="st"
              className="input"
              value={stockId}
              onChange={(e) => {
                setStockId(e.target.value);
                setPrice(String(db.stock.find((s) => s.id === e.target.value)?.price ?? ""));
              }}
            >
              {inStock.length === 0 && <option value="">No tyres in stock. Add them on the Stock page first.</option>}
              {inStock.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.size} · {s.brand} {s.pattern} · {s.qty} in stock
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Quantity</label>
            <Stepper value={qty} onChange={setQty} min={1} max={tyre?.qty ?? 1} />
          </div>
          <div className="field">
            <label htmlFor="sp">Price per tyre, ex VAT (£)</label>
            <input id="sp" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
        </div>
        {can.profit && tyre && unit > 0 && (
          <div
            className="small"
            style={{ marginTop: 10, padding: 10, borderRadius: 10, fontWeight: 600, background: tyreMargin < LOW_MARGIN ? "var(--red-soft)" : "var(--teal-soft)", color: tyreMargin < LOW_MARGIN ? "var(--red-ink)" : "var(--teal-ink)" }}
          >
            {unit < tyre.cost
              ? `Below cost: this tyre cost you ${money(tyre.cost, 2)}. You lose ${money(tyre.cost - unit, 2)} on each one.`
              : tyreMargin < LOW_MARGIN
                ? `Low margin: ${Math.round(tyreMargin)}% on the tyre (cost ${money(tyre.cost, 2)}, list price ${money(tyre.price, 2)}).`
                : `Healthy margin: ${Math.round(tyreMargin)}% on the tyre (cost ${money(tyre.cost, 2)}).`}
          </div>
        )}
        <div className="divider" />
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
          {SERVICES.map((s) => (
            <div key={s.key} className="row small" style={{ gap: 8 }}>
              <Toggle on={!!svc[s.key]} onChange={(v) => setSvc({ ...svc, [s.key]: v })} label={s.label} />
              <span style={{ fontWeight: 600 }}>{s.label}</span>
            </div>
          ))}
        </div>
        <div className="divider" />
        <div className="row wrap" style={{ justifyContent: "space-between", gap: 12 }}>
          <div className="row wrap" style={{ gap: 10 }}>
            <Segmented value={pay} options={PAY_METHODS} onChange={setPay} />
            <select className="input" style={{ width: "auto" }} value={staff} onChange={(e) => setStaff(e.target.value)} aria-label="Sold by">
              {staffList.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="small muted">Total inc VAT{can.profit ? ` · profit ${money(t.margin, 2)}` : ""}</div>
            <div className="total-big" style={{ fontSize: 34 }}>
              <CountUp value={t.total} format={(n) => money(n, 2)} duration={400} />
            </div>
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!tyre || !unit}>
            <Icon name="check" size={15} /> Save and raise invoice
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Invoice({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const { db, reverseSale, logSale } = useStore();
  const { can, shopName } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reversing, setReversing] = useState(false);
  const t = saleTotals(sale);
  const c = sale.customerId ? db.customers.find((x) => x.id === sale.customerId) : undefined;
  const b = business(db, shopName);
  const status = sale.status ?? "Completed";
  const moves = db.movements.filter((m) => m.refId === sale.id);

  async function download() {
    setBusy(true);
    try {
      savePdf(await invoicePdf(sale, db, shopName), fileName("Invoice", sale.number));
      logSale(sale.id, "Downloaded the invoice PDF");
    } catch {
      toast("Could not make the PDF", "alert");
    }
    setBusy(false);
  }

  async function email() {
    setBusy(true);
    try {
      const m = invoiceEmail(sale, db, shopName);
      const how = await emailInvoice(await invoicePdf(sale, db, shopName), fileName("Invoice", sale.number), m.to, m.subject, m.body);
      if (how === "shared") {
        logSale(sale.id, `Shared the invoice${m.to ? ` with ${m.to}` : ""}`);
        toast("Invoice shared", "send");
      } else if (how === "mailto") {
        logSale(sale.id, `Opened an email to ${m.to || "the customer"}`);
        toast("PDF downloaded. Attach it to the email that just opened.", "mail");
      }
    } catch {
      toast("Could not prepare the email", "alert");
    }
    setBusy(false);
  }

  return (
    <Modal title={`Invoice ${sale.number}`} onClose={onClose} wide>
      {status !== "Completed" && (
        <div className="small" style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: "var(--red-soft)", color: "var(--red-ink)", fontWeight: 600 }}>
          {status}: credit note {sale.creditNote}. This sale no longer counts in takings or profit.
        </div>
      )}
      <div style={{ border: "1px solid var(--border)", borderRadius: 14, padding: 20 }}>
        <div className="row wrap" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 18 }}>{b.name}</div>
            <div className="small muted">{b.address || "Add your address under Invoice details"}{b.vatNo ? ` · VAT ${b.vatNo}` : ""}</div>
          </div>
          <div className="small" style={{ textAlign: "right" }}>
            <b className="num">{sale.number}</b>
            <div className="muted">{fmtDate(sale.date)} · {fmtTime(sale.time)}</div>
          </div>
        </div>
        <div className="row wrap small" style={{ margin: "16px 0", gap: 12 }}>
          <span>
            Bill to: <b>{c?.name ?? "Walk-in customer"}</b>
          </span>
          {sale.reg && <Plate reg={sale.reg} />}
          {sale.quoteId && <span className="muted">From quote {db.quotes.find((q) => q.id === sale.quoteId)?.number}</span>}
        </div>
        {sale.lines.map((l) => (
          <div key={l.id} className="qline small">
            <b>{l.label}</b>
            <span className="muted num">{l.qty} × {money(l.unit, 2)}</span>
            <b className="num">{money(l.qty * l.unit, 2)}</b>
          </div>
        ))}
        <div className="grid small" style={{ gap: 6, marginTop: 12, marginLeft: "auto", maxWidth: 260 }}>
          <div className="row" style={{ justifyContent: "space-between" }}><span className="muted">Subtotal</span><b className="num">{money(t.subtotal, 2)}</b></div>
          {t.discount > 0 && <div className="row" style={{ justifyContent: "space-between" }}><span className="muted">Discount {sale.discount}%</span><b className="num">−{money(t.discount, 2)}</b></div>}
          <div className="row" style={{ justifyContent: "space-between" }}><span className="muted">VAT 20%</span><b className="num">{money(t.vat, 2)}</b></div>
          <div className="row" style={{ justifyContent: "space-between", fontSize: 16 }}><b>Total</b><b className="num">{money(t.total, 2)}</b></div>
          <div className="muted">Paid by {payLabel(sale.pay).toLowerCase()}</div>
        </div>
      </div>

      <div className="row wrap" style={{ justifyContent: "space-between", marginTop: 14, gap: 8 }}>
        <span className="small" style={{ visibility: can.profit ? "visible" : "hidden" }}>
          <span className="muted">Only you see this: </span>
          <b style={{ color: t.marginPct < LOW_MARGIN ? "var(--red-ink)" : "var(--teal-ink)" }}>
            profit {money(t.margin, 2)} ({Math.round(t.marginPct)}%)
          </b>
        </span>
        <div className="row wrap" style={{ gap: 8 }}>
          {can.delete && status === "Completed" && (
            <button className="btn sm ghost" onClick={() => setReversing(true)}>
              <Icon name="refresh" size={14} /> Refund or cancel
            </button>
          )}
          <button className="btn sm" onClick={email} disabled={busy} title="Optional. Opens your email or share sheet with the invoice.">
            <Icon name="mail" size={14} /> Email (optional)
          </button>
          <button className="btn sm primary" onClick={download} disabled={busy}>
            <Icon name="download" size={14} /> Download PDF
          </button>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginTop: 16 }}>
        <div>
          <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>History</div>
          {(sale.log ?? [{ at: `${sale.date}T${fmtTime(sale.time)}`, who: sale.staff, what: "Created the sale" }]).map((e, i) => (
            <div key={i} className="small" style={{ padding: "6px 0", borderTop: "1px solid var(--border)" }}>
              <b>{e.who}</b> <span className="muted">{e.what}</span>
              <div className="muted num" style={{ fontSize: 11.5 }}>{fmtStamp(e.at)}</div>
            </div>
          ))}
          <div className="small muted" style={{ paddingTop: 6 }}>Sold by {sale.staff}</div>
        </div>
        <div>
          <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Stock movements</div>
          {moves.length === 0 && <div className="small muted">No tyres moved by this sale.</div>}
          {moves.map((m) => {
            const st = db.stock.find((x) => x.id === m.stockId);
            return (
              <div key={m.id} className="row small" style={{ padding: "6px 0", borderTop: "1px solid var(--border)", justifyContent: "space-between" }}>
                <span>{st ? `${st.brand} ${st.size}` : m.stockId} <span className="muted">· {m.reason}</span></span>
                <b className="num" style={{ color: m.qty < 0 ? "var(--red-ink)" : "var(--teal-ink)" }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</b>
              </div>
            );
          })}
        </div>
      </div>

      {reversing && (
        <Reverse
          sale={sale}
          onClose={() => setReversing(false)}
          onConfirm={(st, restock, reason) => {
            reverseSale(sale.id, st, restock, reason);
            setReversing(false);
            toast(`${sale.number} ${st.toLowerCase()}${restock ? ". Tyres back in stock." : "."}`, "refresh");
          }}
        />
      )}
    </Modal>
  );
}

function fmtStamp(at: string) {
  const [d, t] = at.split("T");
  if (!d || !t) return at;
  if (at.endsWith("Z") || at.includes("+")) {
    const x = new Date(at);
    return `${x.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${x.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return `${fmtDate(d, { day: "numeric", month: "short" })} ${t.slice(0, 5)}`;
}

function Reverse({ sale, onClose, onConfirm }: { sale: Sale; onClose: () => void; onConfirm: (s: "Refunded" | "Cancelled", restock: boolean, reason: string) => void }) {
  const [kind, setKind] = useState<"Refunded" | "Cancelled">("Refunded");
  const [restock, setRestock] = useState(false);
  const [reason, setReason] = useState("");
  const tyres = sale.lines.filter((l) => l.stockId).reduce((n, l) => n + l.qty, 0);
  return (
    <Modal title={`Refund or cancel ${sale.number}`} onClose={onClose}>
      <div className="grid" style={{ gap: 14 }}>
        <Segmented value={kind} options={["Refunded", "Cancelled"]} onChange={(v) => { setKind(v); setRestock(v === "Cancelled"); }} />
        <div className="small muted">
          {kind === "Refunded" ? "The customer gets their money back. A credit note is raised; the invoice number is never reused." : "The sale was entered by mistake or the job didn't happen. A credit note is raised for the record."}
        </div>
        {tyres > 0 && (
          <div className="row" style={{ gap: 10 }}>
            <Toggle on={restock} onChange={setRestock} label="Put tyres back in stock" />
            <span className="small">
              <b>Put the {tyres} tyre{tyres === 1 ? "" : "s"} back in stock</b>
              <div className="muted">Only if they are unused and can be sold again. Fitted tyres usually can’t.</div>
            </span>
          </div>
        )}
        <div className="field">
          <label htmlFor="rv-reason">Reason</label>
          <input id="rv-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. wrong size ordered" />
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn" onClick={onClose}>Back</button>
          <button className="btn primary" disabled={!reason.trim()} onClick={() => onConfirm(kind, restock, reason.trim())}>
            Confirm {kind === "Refunded" ? "refund" : "cancellation"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function BusinessDetails({ onClose }: { onClose: () => void }) {
  const { db, saveBusiness } = useStore();
  const { shopName } = useAuth();
  const toast = useToast();
  const [f, setF] = useState<Business>(business(db, shopName));
  const field = (k: keyof Business, label: string, full = false, placeholder = "") => (
    <div className={`field ${full ? "full" : ""}`}>
      <label htmlFor={`bd-${k}`}>{label}</label>
      <input id={`bd-${k}`} className="input" value={f[k]} placeholder={placeholder} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  return (
    <Modal title="Invoice details" onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveBusiness({ ...f, id: "business" });
          toast("Invoice details saved");
          onClose();
        }}
      >
        <div className="small muted" style={{ marginBottom: 12 }}>These appear on every invoice PDF and invoice email.</div>
        <div className="form-grid">
          {field("name", "Business name", true)}
          {field("address", "Address", true)}
          {field("phone", "Phone")}
          {field("email", "Email")}
          {field("vatNo", "VAT number", false, "GB 123 4567 89")}
          {field("bankName", "Bank name")}
          {field("sortCode", "Sort code", false, "00-00-00")}
          {field("accountNo", "Account number")}
          {field("terms", "Footer / payment terms", true)}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary">Save details</button>
        </div>
      </form>
    </Modal>
  );
}
