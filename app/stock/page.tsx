"use client";

/*
  PitFlow: Stock (opens at /stock)
  Quantities, costs and prices for every tyre line (prices are ex VAT).
*/

import { useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, CountUp, Empty, PageHead, Segmented, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { TyreForm } from "@/components/TyreForm";
import { Season, StockItem, Tier, daysUntil, fmtDate, fmtTime, money } from "@/lib/data";

type Sort = "Size" | "Lowest stock" | "Best margin";

export default function StockPage() {
  const { db, adjustStock } = useStore();
  const { can, isDemo } = useAuth();
  const [form, setForm] = useState<{ item?: StockItem } | null>(null);
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState<"All" | Tier>("All");
  const [season, setSeason] = useState<"All" | Season>("All");
  const [lowOnly, setLowOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("Size");

  const items = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s/g, "");
    const out = db.stock.filter((s) => {
      if (tier !== "All" && s.tier !== tier) return false;
      if (season !== "All" && s.season !== season) return false;
      if (lowOnly && s.qty > s.reorderAt) return false;
      return !q || (s.size + s.brand + s.pattern).toLowerCase().replace(/\s/g, "").includes(q);
    });
    if (sort === "Size") out.sort((a, b) => a.size.localeCompare(b.size) || a.price - b.price);
    if (sort === "Lowest stock") out.sort((a, b) => a.qty / a.reorderAt - b.qty / b.reorderAt);
    if (sort === "Best margin") out.sort((a, b) => (b.price - b.cost) / b.price - (a.price - a.cost) / a.price);
    return out;
  }, [db.stock, search, tier, season, lowOnly, sort]);

  const units = db.stock.reduce((s, x) => s + x.qty, 0);
  const costValue = db.stock.reduce((s, x) => s + x.qty * x.cost, 0);
  const retailValue = db.stock.reduce((s, x) => s + x.qty * x.price, 0);
  const low = db.stock.filter((s) => s.qty <= s.reorderAt);
  const order = low.map((s) => ({ s, n: s.reorderAt * 2 - s.qty }));
  const orderCost = order.reduce((a, o) => a + o.n * o.s.cost, 0);

  return (
    <>
      <PageHead title="Stock" sub="Every tyre on your shelves, what it earns you and what to reorder.">
        {can.purchases && (
          <button className="btn primary" onClick={() => setForm({})}>
            <Icon name="plus" /> Add tyre
          </button>
        )}
        <button
          className="btn"
          disabled={!order.length}
          onClick={() => {
            const text = order.map((o) => `${o.n} × ${o.s.brand} ${o.s.pattern} ${o.s.size}`).join("\n");
            navigator.clipboard?.writeText(text).then(
              () => toast("Reorder list copied"),
              () => toast("Copy is blocked here", "alert"),
            );
          }}
        >
          <Icon name="copy" /> Copy reorder list
        </button>
      </PageHead>

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Tyres in stock</span>
          <div className="value"><CountUp value={units} /></div>
          <div className="small muted">{db.stock.length} product lines</div>
        </Card>
        {can.profit && <><Card className="kpi">
          <span className="label">Stock value at cost</span>
          <div className="value"><CountUp value={costValue} format={(n) => money(n)} /></div>
          <div className="small muted">Ex VAT</div>
        </Card>
        <Card className="kpi">
          <span className="label">Potential sale value</span>
          <div className="value" style={{ color: "var(--purple-ink)" }}><CountUp value={retailValue} format={(n) => money(n)} /></div>
          <div className="small muted">At list prices, ex VAT. Not yet earned</div>
        </Card>
        <Card className="kpi">
          <span className="label">Potential margin on shelf</span>
          <div className="value" style={{ color: "var(--teal-ink)" }}><CountUp value={retailValue - costValue} format={(n) => money(n)} /></div>
          <div className="small muted">If sold at list price</div>
        </Card></>}
        <Card className="kpi">
          <span className="label">Lines to reorder</span>
          <div className="value" style={{ color: low.length ? "var(--amber-ink)" : undefined }}><CountUp value={low.length} /></div>
          <div className="small muted">{can.profit ? `About ${money(orderCost)} to restock` : "At or below their minimum"}</div>
        </Card>
      </div>

      <div className="split-3">
        <Card className="rise" style={{ padding: 0 }}>
          <div className="row wrap" style={{ padding: 16, gap: 10, borderBottom: "1px solid var(--border)" }}>
            <div className="input-icon" style={{ flex: "1 1 200px" }}>
              <Icon name="search" />
              <input className="input" placeholder="Search size or brand, e.g. 205/55" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="input" style={{ width: "auto" }} value={tier} onChange={(e) => setTier(e.target.value as "All" | Tier)} aria-label="Tier">
              <option value="All">All tiers</option>
              <option>Budget</option>
              <option>Mid-range</option>
              <option>Premium</option>
            </select>
            <select className="input" style={{ width: "auto" }} value={season} onChange={(e) => setSeason(e.target.value as "All" | Season)} aria-label="Season">
              <option value="All">All seasons</option>
              <option>Summer</option>
              <option>Winter</option>
              <option>All-season</option>
            </select>
            <button className={`chip ${lowOnly ? "on" : ""}`} onClick={() => setLowOnly(!lowOnly)}>
              <Icon name="alert" size={13} /> Low only
            </button>
          </div>
          <div className="row" style={{ padding: "12px 16px 0", justifyContent: "space-between" }}>
            <span className="small muted">{items.length} lines</span>
            <Segmented value={sort} options={["Size", "Lowest stock", "Best margin"]} onChange={setSort} />
          </div>
          {items.length === 0 ? (
            db.stock.length === 0 ? (
              <Empty icon="tyre" title="No tyres yet">{can.purchases ? "Press Add tyre to put your first one in." : "Your manager can add them here."}</Empty>
            ) : (
              <Empty icon="tyre" title="No tyres match">Clear a filter to see more.</Empty>
            )
          ) : (
            <div className="scroll" style={{ padding: "6px 4px 8px" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Tyre</th>
                    <th>Tier</th>
                    <th style={{ minWidth: 180 }}>In stock</th>
                    <th className="r">Sell (ex VAT)</th>
                    {can.profit && <th className="r">Margin</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((s) => {
                    const isLow = s.qty <= s.reorderAt;
                    const pct = Math.min(100, (s.qty / (s.reorderAt * 2.5)) * 100);
                    const margin = ((s.price - s.cost) / s.price) * 100;
                    return (
                      <tr key={s.id}>
                        <td>
                          <div style={{ fontWeight: 750 }} className="num">{s.size}</div>
                          <div className="small muted">
                            {s.brand} {s.pattern}
                            {s.season !== "Summer" ? ` · ${s.season}` : ""}
                          </div>
                          {daysUntil(s.lastSold) < -60 && <Badge tone="grey">Slow: no sale in {-daysUntil(s.lastSold)} days</Badge>}
                        </td>
                        <td>
                          <Badge tone={s.tier === "Premium" ? "purple" : s.tier === "Mid-range" ? "teal" : "grey"}>{s.tier}</Badge>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <button className="btn sm icon" aria-label={`Remove one ${s.size}`} onClick={() => adjustStock(s.id, -1)}>
                              <Icon name="minus" size={14} />
                            </button>
                            <div style={{ flex: 1, minWidth: 60 }}>
                              <div className="row small" style={{ justifyContent: "space-between" }}>
                                <b className="num" style={{ color: isLow ? "var(--amber-ink)" : undefined }}>{s.qty}</b>
                                <span className="muted">min {s.reorderAt}</span>
                              </div>
                              <div className="meter" style={{ height: 6, marginTop: 4 }}>
                                <i style={{ width: `${pct}%`, background: s.qty < s.reorderAt / 2 ? "var(--red)" : isLow ? "var(--amber)" : "var(--teal)", transition: "width .4s var(--ease)" }} />
                              </div>
                            </div>
                            <button className="btn sm icon" aria-label={`Add one ${s.size}`} onClick={() => adjustStock(s.id, 1)}>
                              <Icon name="plus" size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="r num">
                          <b>{money(s.price)}</b>
                          {can.profit && <div className="small muted">cost {money(s.cost)}</div>}
                        </td>
                        {can.profit && <td className="r num" style={{ fontWeight: 700, color: margin < 30 ? "var(--amber-ink)" : "var(--teal-ink)" }}>
                          {Math.round(margin)}%
                          <div>
                            <button className="btn sm ghost" aria-label={`Edit ${s.brand} ${s.size}`} onClick={() => setForm({ item: s })}>Edit</button>
                          </div>
                        </td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="sticky grid" style={{ gap: 16 }}>
          <Card className="rise">
            <div className="card-head">
              <div>
                <h2>Suggested reorder</h2>
                <div className="sub">Brings each line back to twice its minimum</div>
              </div>
            </div>
            {order.length === 0 && <div className="small muted">Nothing to reorder. Nice.</div>}
            {order.map((o) => (
              <div key={o.s.id} className="row small" style={{ padding: "9px 0", borderTop: "1px solid var(--border)" }}>
                <span className="num" style={{ fontWeight: 800, width: 34 }}>{o.n}×</span>
                <span style={{ flex: 1 }}>
                  <b>{o.s.size}</b> <span className="muted">{o.s.brand}</span>
                </span>
                {can.profit && <span className="num muted">{money(o.n * o.s.cost)}</span>}
              </div>
            ))}
            {order.length > 0 && can.profit && (
              <>
                <div className="divider" />
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span className="muted">Estimated cost, ex VAT</span>
                  <b className="num">{money(orderCost)}</b>
                </div>
                <button
                  className="btn teal"
                  style={{ width: "100%", marginTop: 14 }}
                  onClick={() => {
                    order.forEach((o) => adjustStock(o.s.id, o.n));
                    toast(`Marked ${order.length} lines as delivered${isDemo ? " (demo)" : ""}`, "stock");
                  }}
                >
                  <Icon name="check" size={15} /> Mark order as delivered
                </button>
              </>
            )}
          </Card>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 12 }}>Stock by tier</h2>
            {(["Budget", "Mid-range", "Premium"] as Tier[]).map((t) => {
              const n = db.stock.filter((s) => s.tier === t).reduce((a, s) => a + s.qty, 0);
              return (
                <div key={t} style={{ padding: "7px 0" }}>
                  <div className="row small" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                    <span style={{ fontWeight: 600 }}>{t}</span>
                    <span className="num muted">{n} tyres · {Math.round((n / Math.max(1, units)) * 100)}%</span>
                  </div>
                  <div className="meter">
                    <i style={{ width: `${(n / Math.max(1, units)) * 100}%`, background: t === "Premium" ? "var(--purple)" : t === "Mid-range" ? "var(--teal)" : "var(--amber)" }} />
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      </div>
      <Movements />
      {form && <TyreForm item={form.item} onClose={() => setForm(null)} />}
    </>
  );
}

const MOVE_TONE = { Sale: "purple", Purchase: "teal", Refund: "amber", "Cancelled sale": "amber", Adjustment: "grey" } as const;

/* Every change to a stock quantity, newest first, so any number can be traced. */
function Movements() {
  const { db } = useStore();
  const [show, setShow] = useState(15);
  const [filter, setFilter] = useState<"All" | "In" | "Out">("All");
  const list = db.movements.filter((m) => (filter === "All" ? true : filter === "In" ? m.qty > 0 : m.qty < 0));
  return (
    <Card className="rise" style={{ marginTop: 16 }}>
      <div className="card-head">
        <div>
          <h2>Stock movements</h2>
          <span className="sub">Every tyre in and out: sales, deliveries, refunds and stock counts.</span>
        </div>
        <Segmented value={filter} options={["All", "In", "Out"]} onChange={setFilter} />
      </div>
      {list.length === 0 && <Empty icon="stock" title="No movements yet">They appear here as you sell and receive tyres.</Empty>}
      <div className="scroll">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Tyre</th>
              <th>Why</th>
              <th>Reference</th>
              <th className="r">Change</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, show).map((m) => {
              const st = db.stock.find((x) => x.id === m.stockId);
              return (
                <tr key={m.id}>
                  <td className="small num">{fmtDate(m.date, { day: "numeric", month: "short" })} {fmtTime(m.time)}</td>
                  <td className="small"><b>{st?.size}</b> <span className="muted">{st ? `${st.brand} ${st.pattern}` : m.stockId}</span></td>
                  <td><Badge tone={MOVE_TONE[m.reason]}>{m.reason}</Badge></td>
                  <td className="small num">{m.ref}</td>
                  <td className="r num"><b style={{ color: m.qty < 0 ? "var(--red-ink)" : "var(--teal-ink)" }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</b></td>
                  <td className="small muted">{m.who}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {list.length > show && (
        <button className="btn sm ghost" style={{ marginTop: 10 }} onClick={() => setShow((n) => n + 30)}>
          Show more ({list.length - show} older)
        </button>
      )}
    </Card>
  );
}
