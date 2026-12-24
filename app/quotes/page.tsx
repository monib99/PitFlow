"use client";

/*
  PitFlow: Quotes (opens at /quotes)
  Pipeline board plus the quote calculator. DEMO DATA ONLY, nothing is sent
  to customers. Prices are examples, ex VAT, with VAT added at 20%.
*/

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AddCustomer } from "@/components/AddCustomer";
import { Checkout } from "@/components/Checkout";
import { Icon } from "@/components/brand";
import { Badge, Card, CountUp, Empty, PageHead, Plate, Segmented, Toggle, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/query";
import { QUOTE_STATUSES, Quote, QuoteLine, QuoteStatus, SERVICES, StockItem, Tier, daysFromToday, daysUntil, fmtDate, money, quoteTotals, uid } from "@/lib/data";

const STATUS_TONE: Record<QuoteStatus, "grey" | "purple" | "amber" | "teal" | "red"> = { Draft: "grey", Sent: "purple", "Follow-up": "amber", Won: "teal", Lost: "red" };
const TIER_TONE: Record<Tier, "grey" | "purple" | "teal"> = { Budget: "grey", "Mid-range": "teal", Premium: "purple" };

type View = "Pipeline" | "Calculator";

export default function QuotesPage() {
  const query = useQuery();
  const [view, setView] = useState<View>("Pipeline");
  const [editing, setEditing] = useState<{ id?: string; customer?: string; vehicle?: string; qty?: number; key: number }>({ key: 0 });

  useEffect(() => {
    if (query.get("new") || query.get("id")) {
      setEditing({ id: query.get("id") ?? undefined, customer: query.get("customer") ?? undefined, vehicle: query.get("vehicle") ?? undefined, qty: Number(query.get("qty")) || undefined, key: Date.now() });
      setView("Calculator");
    }
  }, [query]);

  return (
    <>
      <PageHead title="Quotes" sub="Build accurate tyre quotes in seconds, then track every one until it is won.">
        <Segmented value={view} options={["Pipeline", "Calculator"]} onChange={setView} />
        <button
          className="btn primary"
          onClick={() => {
            setEditing({ key: Date.now() });
            setView("Calculator");
          }}
        >
          <Icon name="plus" /> New quote
        </button>
      </PageHead>
      {view === "Pipeline" ? (
        <Pipeline
          onOpen={(id) => {
            setEditing({ id, key: Date.now() });
            setView("Calculator");
          }}
        />
      ) : (
        <Calculator key={editing.key} init={editing} onDone={() => setView("Pipeline")} />
      )}
    </>
  );
}

/* ---------- Pipeline board (drag cards between columns) ---------- */
function Pipeline({ onOpen }: { onOpen: (id: string) => void }) {
  const { db, setQuoteStatus } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [converting, setConverting] = useState<Quote | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<QuoteStatus | null>(null);
  const cust = (id: string) => db.customers.find((c) => c.id === id);
  const veh = (id: string) => db.vehicles.find((v) => v.id === id);

  const totals = useMemo(() => {
    const won = db.quotes.filter((q) => q.status === "Won");
    const open = db.quotes.filter((q) => ["Draft", "Sent", "Follow-up"].includes(q.status));
    return {
      open: open.reduce((s, q) => s + quoteTotals(q).total, 0),
      won: won.reduce((s, q) => s + quoteTotals(q).total, 0),
      avg: db.quotes.length ? db.quotes.reduce((s, q) => s + quoteTotals(q).total, 0) / db.quotes.length : 0,
    };
  }, [db.quotes]);

  return (
    <>
      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Open pipeline</span>
          <div className="value"><CountUp value={totals.open} format={(n) => money(n)} /></div>
          <div className="small muted">Draft, sent and follow-up, inc VAT</div>
        </Card>
        <Card className="kpi">
          <span className="label">Won</span>
          <div className="value" style={{ color: "var(--teal-ink)" }}><CountUp value={totals.won} format={(n) => money(n)} /></div>
          <div className="small muted">{db.quotes.filter((q) => q.status === "Won").length} quotes</div>
        </Card>
        <Card className="kpi">
          <span className="label">Average quote</span>
          <div className="value"><CountUp value={totals.avg} format={(n) => money(n)} /></div>
          <div className="small muted">Across {db.quotes.length} quotes</div>
        </Card>
      </div>
      <div className="small muted rise" style={{ marginBottom: 10 }}>
        Drag a card to change its stage, or click it to edit.
      </div>
      <div className="board rise">
        {QUOTE_STATUSES.map((s) => {
          const qs = db.quotes.filter((q) => q.status === s);
          const sum = qs.reduce((a, q) => a + quoteTotals(q).total, 0);
          return (
            <div
              key={s}
              className={`col ${over === s ? "drop" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(s);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={() => {
                if (drag) {
                  const q = db.quotes.find((x) => x.id === drag);
                  if (q && q.status !== s) {
                    setQuoteStatus(drag, s);
                    toast(`${q.number} moved to ${s}`);
                  }
                }
                setDrag(null);
                setOver(null);
              }}
            >
              <div className="col-head">
                <span className="row" style={{ gap: 7 }}>
                  <Badge tone={STATUS_TONE[s]} dot>{s}</Badge>
                  <span className="muted">{qs.length}</span>
                </span>
                <span className="small muted num">{money(sum)}</span>
              </div>
              {qs.length === 0 && <div className="small muted" style={{ textAlign: "center", padding: "24px 8px" }}>Drop a quote here</div>}
              {qs.map((q) => {
                const c = cust(q.customerId);
                const v = veh(q.vehicleId);
                const age = -daysUntil(q.created);
                return (
                  <div
                    key={q.id}
                    className={`qcard ${drag === q.id ? "dragging" : ""}`}
                    draggable
                    onDragStart={() => setDrag(q.id)}
                    onDragEnd={() => setDrag(null)}
                    onClick={() => onOpen(q.id)}
                  >
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <b className="num small">{q.number}</b>
                      <span className="small muted">{age === 0 ? "today" : `${age}d ago`}</span>
                    </div>
                    <div style={{ fontWeight: 700, margin: "6px 0 2px" }}>{c?.name}</div>
                    <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
                      {v ? <Plate reg={v.reg} /> : <span />}
                      <b className="num">{money(quoteTotals(q).total)}</b>
                    </div>
                    {q.saleId ? (
                      <button
                        className="btn sm"
                        style={{ width: "100%", marginTop: 10 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/sales?id=${q.saleId}`);
                        }}
                      >
                        <Icon name="check" size={14} /> Invoiced {db.sales.find((x) => x.id === q.saleId)?.number}
                      </button>
                    ) : (
                      q.status !== "Lost" && (
                        <button
                          className={`btn sm ${q.status === "Won" ? "primary" : ""}`}
                          style={{ width: "100%", marginTop: 10 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConverting(q);
                          }}
                        >
                          <Icon name="pound" size={14} /> Convert to sale
                        </button>
                      )
                    )}
                    <select
                      className="input"
                      aria-label="Stage"
                      value={q.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        setQuoteStatus(q.id, e.target.value as QuoteStatus);
                        toast(`${q.number} moved to ${e.target.value}`);
                      }}
                      style={{ height: 32, fontSize: 13, marginTop: 10 }}
                    >
                      {QUOTE_STATUSES.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {converting && <Checkout quote={converting} onClose={() => setConverting(null)} onDone={(id) => router.push(`/sales?id=${id}`)} />}
    </>
  );
}

/* ---------- Quote calculator ---------- */
function Calculator({ init, onDone }: { init: { id?: string; customer?: string; vehicle?: string; qty?: number }; onDone: () => void }) {
  const { db, saveQuote, addCustomer } = useStore();
  const { can, isDemo } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const existing = init.id ? db.quotes.find((q) => q.id === init.id) : undefined;
  const [newCustomer, setNewCustomer] = useState(false);
  const [converting, setConverting] = useState<Quote | null>(null);
  const invoiced = existing?.saleId ? db.sales.find((x) => x.id === existing.saleId) : undefined;

  const firstVehicle = init.vehicle ? db.vehicles.find((v) => v.id === init.vehicle) : undefined;
  const startCustomer = existing?.customerId ?? firstVehicle?.customerId ?? init.customer ?? db.customers[0]?.id ?? "";
  const [customerId, setCustomerId] = useState(startCustomer);
  const [vehicleId, setVehicleId] = useState(existing?.vehicleId ?? firstVehicle?.id ?? db.vehicles.find((v) => v.customerId === startCustomer)?.id ?? "");
  const vehicle = db.vehicles.find((v) => v.id === vehicleId);

  const existingTyre = existing?.lines.find((l) => l.kind === "tyre");
  const [size, setSize] = useState(existingTyre ? db.stock.find((s) => s.id === existingTyre.stockId)?.size ?? "" : vehicle?.tyreSize ?? "");
  const [stockId, setStockId] = useState<string | undefined>(existingTyre?.stockId);
  const [qty, setQty] = useState(existingTyre?.qty ?? init.qty ?? 4);
  const [services, setServices] = useState<Record<string, boolean>>(() => {
    if (existing) return Object.fromEntries(SERVICES.map((s) => [s.key, existing.lines.some((l) => l.label === s.label)]));
    return { fit: true, valve: false, disposal: true, tpms: false, align: false };
  });
  const [discount, setDiscount] = useState(existing?.discount ?? 0);
  const [note, setNote] = useState(existing?.note ?? "");
  const [tierFilter, setTierFilter] = useState<"All" | Tier>("All");
  const [msgKey, setMsgKey] = useState(0);

  const vehiclesFor = db.vehicles.filter((v) => v.customerId === customerId);
  const sizes = Array.from(new Set([...(vehicle ? [vehicle.tyreSize] : []), ...db.stock.map((s) => s.size)])).filter(Boolean);
  const options = db.stock.filter((s) => s.size === size && (tierFilter === "All" || s.tier === tierFilter)).sort((a, b) => a.price - b.price);
  const tyre = db.stock.find((s) => s.id === stockId && s.size === size);

  // pick a sensible default tyre (mid-range first) whenever the size changes
  useEffect(() => {
    if (tyre) return;
    const all = db.stock.filter((s) => s.size === size);
    const pick = all.find((s) => s.tier === "Mid-range") ?? all[0];
    setStockId(pick?.id);
  }, [size, tyre, db.stock]);

  const lines: QuoteLine[] = useMemo(() => {
    const out: QuoteLine[] = [];
    if (tyre) out.push({ id: "tyre", label: `${tyre.brand} ${tyre.pattern} ${tyre.size}`, qty, unit: tyre.price, kind: "tyre", stockId: tyre.id, cost: tyre.cost });
    SERVICES.forEach((s) => {
      if (services[s.key]) out.push({ id: s.key, label: s.label, qty: s.perTyre ? qty : 1, unit: s.unit, kind: "service" });
    });
    return out;
  }, [tyre, qty, services]);

  const t = quoteTotals({ lines, discount });
  const c = db.customers.find((x) => x.id === customerId);
  const number = existing?.number ?? `Q-${Math.max(1000, ...db.quotes.map((q) => Number(q.number.replace(/\D/g, "")) || 0)) + 1}`;

  const message = `Hi ${c?.type === "Business" ? "there" : c?.name.split(" ")[0] ?? "there"}, here is your quote ${number} for ${vehicle?.reg ?? "your vehicle"}: ${qty} × ${tyre ? `${tyre.brand} ${tyre.pattern}` : "tyres"} (${size})${services.fit ? ", fitted and balanced" : ""}${services.align ? ", plus wheel alignment" : ""}. Total ${money(t.total, 2)} including VAT. We can fit them this week. Reply YES and we'll book you in.`;

  function build(status: QuoteStatus): Quote | null {
    if (!customerId || !tyre) {
      toast("Pick a customer and a tyre first", "alert");
      return null;
    }
    const q: Quote = {
      id: existing?.id ?? uid("q"),
      number,
      customerId,
      vehicleId,
      status,
      created: existing?.created ?? daysFromToday(0),
      lines: lines.map((l) => ({ ...l, id: uid("l") })),
      discount,
      note,
      saleId: existing?.saleId,
    };
    return q;
  }

  function save(status: QuoteStatus) {
    const q = build(status);
    if (!q) return;
    saveQuote(q);
    toast(status === "Sent" ? `${number} marked as sent ${isDemo ? "(demo, nothing sent)" : "(PitFlow doesn't send it for you yet)"}` : `${number} saved`, status === "Sent" ? "send" : "check");
    onDone();
  }

  return (
    <div className="split">
      <div className="grid" style={{ gap: 16 }}>
        <Card className="rise">
          <Step n={1} title="Customer and vehicle" />
          <div className="form-grid">
            <div className="field">
              <label htmlFor="qc" className="row" style={{ justifyContent: "space-between" }}>
                <span>Customer</span>
                <button type="button" className="btn sm ghost" style={{ height: 24, padding: "0 8px" }} onClick={() => setNewCustomer(true)}>
                  <Icon name="plus" size={13} /> New customer
                </button>
              </label>
              <select
                id="qc"
                className="input"
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  const v = db.vehicles.find((x) => x.customerId === e.target.value);
                  setVehicleId(v?.id ?? "");
                  if (v) setSize(v.tyreSize);
                }}
              >
                {db.customers.length === 0 && <option value="">No customers yet</option>}
                {[...db.customers].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
                  <option key={x.id} value={x.id}>{x.name}{x.phone ? ` · ${x.phone}` : ""}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="qv">Vehicle</label>
              <select
                id="qv"
                className="input"
                value={vehicleId}
                onChange={(e) => {
                  setVehicleId(e.target.value);
                  const v = db.vehicles.find((x) => x.id === e.target.value);
                  if (v) setSize(v.tyreSize);
                }}
              >
                {vehiclesFor.length === 0 && <option value="">No vehicles on file</option>}
                {vehiclesFor.map((v) => (
                  <option key={v.id} value={v.id}>{[v.reg, `${v.make} ${v.model}`.trim()].filter(Boolean).join(" · ")}</option>
                ))}
              </select>
            </div>
          </div>
          {c && (
            <div className="row wrap small muted" style={{ marginTop: 12, gap: 14 }}>
              <span className="row" style={{ gap: 5 }}><Icon name="user" size={14} /> {c.type}</span>
              {c.phone && <span className="row" style={{ gap: 5 }}><Icon name="phone" size={14} /> {c.phone}</span>}
              {c.email && <span className="row" style={{ gap: 5 }}><Icon name="mail" size={14} /> {c.email}</span>}
              {c.town && <span className="row" style={{ gap: 5 }}><Icon name="pin" size={14} /> {c.town}</span>}
            </div>
          )}
          {vehicle && (
            <div className="row wrap" style={{ marginTop: 12, gap: 10 }}>
              <Plate reg={vehicle.reg} />
              <span className="small muted">
                Fitted size {vehicle.tyreSize} · lowest tread {Math.min(...vehicle.tread)}mm
              </span>
            </div>
          )}
        </Card>

        <Card className="rise">
          <Step n={2} title="Tyres" />
          <div className="row wrap" style={{ gap: 10, marginBottom: 12 }}>
            <div className="field" style={{ flex: "1 1 180px" }}>
              <label htmlFor="qs">Size</label>
              <select id="qs" className="input" value={size} onChange={(e) => setSize(e.target.value)}>
                {sizes.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Quantity</label>
              <Segmented value={String(qty) as "1" | "2" | "4"} options={["1", "2", "4"]} onChange={(v) => setQty(Number(v))} />
            </div>
          </div>
          <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
            {(["All", "Budget", "Mid-range", "Premium"] as const).map((x) => (
              <button key={x} className={`chip ${tierFilter === x ? "on" : ""}`} onClick={() => setTierFilter(x)}>{x}</button>
            ))}
          </div>
          {options.length === 0 && <Empty icon="tyre" title="Nothing in stock in this size">Pick another size or tier, or add it in Stock.</Empty>}
          <div className="grid stagger" style={{ gap: 8 }}>
            {options.map((s) => (
              <TyreOption key={s.id} s={s} on={s.id === stockId} qty={qty} onPick={() => setStockId(s.id)} />
            ))}
          </div>
        </Card>

        <Card className="rise">
          <Step n={3} title="Labour and extras" />
          {SERVICES.map((s) => (
            <div key={s.key} className="row" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
              <Toggle on={!!services[s.key]} onChange={(v) => setServices({ ...services, [s.key]: v })} label={s.label} />
              <span style={{ flex: 1, fontWeight: 600 }}>{s.label}</span>
              <span className="small muted num">
                {money(s.unit, 2)}
                {s.perTyre ? " per tyre" : ""}
              </span>
            </div>
          ))}
          <div className="divider" />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <label htmlFor="qd" style={{ fontWeight: 600 }}>Discount</label>
            <b className="num">{discount}%</b>
          </div>
          <input id="qd" type="range" min={0} max={20} step={1} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} style={{ width: "100%", accentColor: "#635BFF", marginTop: 8 }} />
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="qn">Internal note</label>
            <textarea id="qn" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only your team sees this" />
          </div>
        </Card>
      </div>

      <div className="sticky grid" style={{ gap: 16 }}>
        <Card className="rise" style={{ overflow: "hidden" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <div className="small muted">Quote {number}</div>
              <div style={{ fontWeight: 700 }}>{c?.name}</div>
            </div>
            {existing && <Badge tone={STATUS_TONE[existing.status]} dot>{existing.status}</Badge>}
          </div>
          <div style={{ margin: "18px 0 4px" }} className="small muted">
            Total to pay, inc VAT
          </div>
          <div className="total-big">
            <CountUp value={t.total} format={(n) => money(n, 2)} duration={500} />
          </div>
          <div className="divider" />
          {lines.map((l) => (
            <div key={l.id} className="qline small">
              <span>
                <b>{l.label}</b>
              </span>
              <span className="muted num">
                {l.qty} × {money(l.unit, 2)}
              </span>
              <b className="num">{money(l.qty * l.unit, 2)}</b>
            </div>
          ))}
          <div className="grid small" style={{ gap: 6, marginTop: 12 }}>
            <Row label="Subtotal" value={money(t.subtotal, 2)} />
            {discount > 0 && <Row label={`Discount ${discount}%`} value={`−${money(t.discount, 2)}`} />}
            <Row label="VAT 20%" value={money(t.vat, 2)} />
          </div>
          {can.profit && <>
          <div className="divider" />
          <div className="row small" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <span className="muted">Your margin (not shown to customer)</span>
            <b className="num" style={{ color: t.marginPct < 20 ? "var(--red-ink)" : "var(--teal-ink)" }}>
              {money(t.margin, 2)} · {Math.round(t.marginPct)}%
            </b>
          </div>
          <div className="meter">
            <i key={Math.round(t.marginPct)} style={{ width: `${Math.max(0, Math.min(100, t.marginPct))}%`, background: t.marginPct < 20 ? "var(--red)" : "linear-gradient(90deg,var(--teal),var(--purple))" }} />
          </div>
          </>}
          {invoiced ? (
            <div className="row wrap" style={{ marginTop: 18 }}>
              <div className="small" style={{ flex: 1, padding: 10, borderRadius: 10, background: "var(--teal-soft)", color: "var(--teal-ink)", fontWeight: 600 }}>
                Sold: invoice {invoiced.number}
              </div>
              <button className="btn" onClick={() => router.push(`/sales?id=${invoiced.id}`)}>Open invoice</button>
            </div>
          ) : (
            <>
              <div className="row wrap" style={{ marginTop: 18 }}>
                <button className="btn" onClick={() => save(existing?.status ?? "Draft")}>
                  Save
                </button>
                <button className="btn primary" style={{ flex: 1 }} onClick={() => save("Sent")}>
                  <Icon name="send" size={15} /> Approve and mark sent
                </button>
              </div>
              <button
                className="btn"
                style={{ width: "100%", marginTop: 8 }}
                onClick={() => {
                  const q = build(existing?.status ?? "Draft");
                  if (!q) return;
                  saveQuote(q);
                  setConverting(q);
                }}
              >
                <Icon name="pound" size={15} /> Customer accepted: convert to sale
              </button>
            </>
          )}
        </Card>

        <Card className="ai rise">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="ai-tag">
              <Icon name="sparkles" size={12} /> Message draft
            </span>
            <button className="btn sm ghost" onClick={() => setMsgKey((k) => k + 1)}>
              <Icon name="refresh" size={14} /> Rewrite
            </button>
          </div>
          <Typewriter key={msgKey + message} text={message} />
          <div className="row" style={{ justifyContent: "space-between", marginTop: 10 }}>
            <span className="small muted">You approve before anything is sent.</span>
            <button
              className="btn sm"
              onClick={() => {
                navigator.clipboard?.writeText(message).then(
                  () => toast("Message copied"),
                  () => toast("Copy is blocked here", "alert"),
                );
              }}
            >
              <Icon name="copy" size={14} /> Copy
            </button>
          </div>
        </Card>
        {existing && (
          <div className="small muted" style={{ textAlign: "center" }}>
            Created {fmtDate(existing.created)}
          </div>
        )}
      </div>
      {newCustomer && (
        <AddCustomer
          onClose={() => setNewCustomer(false)}
          onSave={(cust, v) => {
            addCustomer(cust, v);
            setCustomerId(cust.id);
            setVehicleId(v?.id ?? "");
            if (v?.tyreSize) setSize(v.tyreSize);
            setNewCustomer(false);
            toast(`${cust.name} added and picked for this quote`);
          }}
        />
      )}
      {converting && <Checkout quote={converting} onClose={() => setConverting(null)} onDone={(id) => router.push(`/sales?id=${id}`)} />}
    </div>
  );
}

function Step({ n, title }: { n: number; title: string }) {
  return (
    <div className="row" style={{ marginBottom: 14 }}>
      <span style={{ width: 26, height: 26, borderRadius: 8, display: "grid", placeItems: "center", background: "var(--purple)", color: "#fff", fontWeight: 800, fontSize: 13 }}>{n}</span>
      <h2 style={{ fontSize: 16 }}>{title}</h2>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="row" style={{ justifyContent: "space-between" }}>
      <span className="muted">{label}</span>
      <span className="num" style={{ fontWeight: 650 }}>{value}</span>
    </div>
  );
}

function TyreOption({ s, on, qty, onPick }: { s: StockItem; on: boolean; qty: number; onPick: () => void }) {
  const short = s.qty < qty;
  return (
    <button type="button" className={`option ${on ? "on" : ""}`} onClick={onPick}>
      <span style={{ width: 40, height: 40, borderRadius: 12, display: "grid", placeItems: "center", background: on ? "var(--purple)" : "var(--hover)", color: on ? "#fff" : "var(--ink-2)", transition: "all .2s" }}>
        <Icon name="tyre" size={20} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="row" style={{ gap: 6 }}>
          <b>{s.brand}</b> <span className="muted">{s.pattern}</span>
        </span>
        <span className="row small" style={{ gap: 6, marginTop: 3 }}>
          <Badge tone={TIER_TONE[s.tier]}>{s.tier}</Badge>
          {s.season !== "Summer" && <Badge tone="amber">{s.season}</Badge>}
          <span style={{ color: short ? "var(--red-ink)" : "var(--muted)", fontWeight: short ? 700 : 500 }}>{short ? `Only ${s.qty} in stock` : `${s.qty} in stock`}</span>
        </span>
      </span>
      <span style={{ textAlign: "right" }}>
        <b className="num" style={{ display: "block" }}>{money(s.price * 1.2, 2)}</b>
        <span className="small muted">each inc VAT</span>
      </span>
    </button>
  );
}

function Typewriter({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setN(text.length);
      return;
    }
    setN(0);
    const id = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(id), x) : x + 3)), 16);
    return () => clearInterval(id);
  }, [text]);
  return (
    <p className={n < text.length ? "typing" : ""} style={{ margin: "12px 0 0", lineHeight: 1.65, fontSize: 14.5 }}>
      {text.slice(0, n)}
    </p>
  );
}
