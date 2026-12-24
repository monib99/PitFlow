"use client";

/*
  PitFlow: Dashboard (opens at /)
  The demo shop shows a made-up revenue history; every other figure comes from the shop's records.
*/

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { AreaChart, Badge, Card, CountUp, Ring, Segmented, Sparkline, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { BAYS, LOW_MARGIN, daysFromToday, daysUntil, demoRevenue, fmtDate, fmtTime, liveSales, money, quoteTotals, saleTotals } from "@/lib/data";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const { db, toggleTask, setQuoteStatus } = useStore();
  const { can, isDemo } = useAuth();
  const toast = useToast();
  const [range, setRange] = useState<"7 days" | "30 days">("30 days");
  const [dismissed, setDismissed] = useState<string[]>([]);

  const today = daysFromToday(0);
  const todaySales = liveSales(db.sales).filter((x) => x.date === today);
  const day = todaySales.reduce(
    (a, x) => {
      const t = saleTotals(x);
      return { total: a.total + t.total, net: a.net + t.net, profit: a.profit + t.margin };
    },
    { total: 0, net: 0, profit: 0 },
  );
  const lowMarginSales = todaySales.filter((x) => saleTotals(x).marginPct < LOW_MARGIN);
  const costRises = db.purchases
    .filter((p) => daysUntil(p.date) > -14)
    .flatMap((p) => p.lines.map((l) => ({ l, p })))
    .filter(({ l }) => {
      const prev = db.supplierPrices.find((x) => x.stockId === l.stockId && x.supplier === "Midlands Tyre Supply");
      return prev ? l.cost > prev.cost : false;
    });
  const slow = db.stock.filter((x) => daysUntil(x.lastSold) < -60 && x.qty > 0);
  const revenue = useMemo(() => {
    if (!isDemo) {
      const taken = new Map<string, number>();
      liveSales(db.sales).forEach((x) => taken.set(x.date, (taken.get(x.date) ?? 0) + saleTotals(x).total));
      return Array.from({ length: 30 }, (_, i) => daysFromToday(i - 29)).map((d) => ({ day: d, value: Math.round(taken.get(d) ?? 0) }));
    }
    const r = demoRevenue();
    r[r.length - 1] = { ...r[r.length - 1], value: Math.round(day.total) };
    return r;
  }, [day.total, db.sales, isDemo]);
  const series = range === "7 days" ? revenue.slice(-7) : revenue;

  const todays = db.bookings.filter((b) => b.date === today).sort((a, b) => a.start - b.start);
  const left = todays.filter((b) => b.status !== "Done").length;

  const open = db.quotes.filter((q) => ["Draft", "Sent", "Follow-up"].includes(q.status));
  const openValue = open.reduce((s, q) => s + quoteTotals(q).total, 0);
  const tyres = db.stock.reduce((s, x) => s + x.qty, 0);
  const stockCost = db.stock.reduce((s, x) => s + x.qty * x.cost, 0);
  const stockSale = db.stock.reduce((s, x) => s + x.qty * x.price, 0);
  const low = db.stock.filter((s) => s.qty <= s.reorderAt).sort((a, b) => a.qty / a.reorderAt - b.qty / b.reorderAt);

  const cust = (id: string) => db.customers.find((c) => c.id === id);
  const veh = (id: string) => db.vehicles.find((v) => v.id === id);

  const followUps = db.quotes.filter((q) => (q.status === "Follow-up" || q.status === "Sent") && !dismissed.includes(q.id)).slice(0, 3);
  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();

  return (
    <div className="grid" style={{ gap: 18 }}>
      {/* Hero */}
      <section className="hero rise">
        <svg className="tyre-art" width="300" height="300" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.2">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" />
        </svg>
        <div style={{ position: "relative", maxWidth: 640 }}>
          <div className="row small" style={{ opacity: 0.85, marginBottom: 8 }}>
            <span className="live" /> {fmtDate(today, { weekday: "long", day: "numeric", month: "long" })}
          </div>
          <h2>{greeting()}. Here is your shop today.</h2>
          <p style={{ margin: "8px 0 18px", opacity: 0.9, fontSize: 15 }}>
            So far today: {money(day.total)} taken{can.profit ? ` and ${money(day.profit)} gross profit` : ""}. {left} bookings still to go and {open.length} open quotes worth {money(openValue)}.
          </p>
          <div className="row wrap">
            <Link href="/sales?new=1" className="btn" style={{ background: "#fff", color: "#4B44D6", borderColor: "transparent" }}>
              <Icon name="plus" /> Record a sale
            </Link>
            <Link href="/quotes?new=1" className="btn" style={{ background: "rgba(255,255,255,.14)", color: "#fff", borderColor: "rgba(255,255,255,.25)" }}>
              <Icon name="quote" /> New quote
            </Link>
            <Link href="/bookings" className="btn" style={{ background: "rgba(255,255,255,.14)", color: "#fff", borderColor: "rgba(255,255,255,.25)" }}>
              <Icon name="calendar" /> Today&apos;s bookings
            </Link>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid kpis stagger">
        <Card className="kpi" lift>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="label">Takings today</span>
            <span className="trend t-grey">{todaySales.length} invoices</span>
          </div>
          <div className="value">
            <CountUp value={day.total} format={(n) => money(n)} />
          </div>
          <div style={{ marginTop: 10 }}>
            <Sparkline data={revenue.slice(-14).map((d) => d.value)} />
          </div>
        </Card>
        {can.profit && <Card className="kpi" lift>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <span className="label">Gross profit today</span>
              <div className="value" style={{ color: "var(--teal-ink)" }}>
                <CountUp value={day.profit} format={(n) => money(n)} />
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                After tyre costs, before VAT
              </div>
            </div>
            <Ring value={day.net ? (day.profit / day.net) * 100 : 0} color="var(--teal)" size={70} />
          </div>
        </Card>}
        <Card className="kpi" lift>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="label">Open quote value</span>
            <span className="icon t-amber">
              <Icon name="quote" />
            </span>
          </div>
          <div className="value">
            <CountUp value={openValue} format={(n) => money(n)} />
          </div>
          <div className="small muted" style={{ marginTop: 6 }}>
            {open.length} quotes waiting · {db.quotes.filter((q) => q.status === "Follow-up").length} need a nudge
          </div>
        </Card>
        <Card className="kpi" lift>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="label">Tyres in stock</span>
            <span className="icon t-teal">
              <Icon name="stock" />
            </span>
          </div>
          <div className="value">
            <CountUp value={tyres} />
          </div>
          <div className="small" style={{ marginTop: 6, color: low.length ? "var(--amber-ink)" : "var(--muted)", fontWeight: 600 }}>
            {low.length} lines at or below reorder level
          </div>
        </Card>
      </div>

      {can.profit && (
        <Card className="rise" style={{ marginTop: 16 }}>
          <div className="card-head">
            <div>
              <h2>Stock valuation</h2>
              <span className="sub">{tyres} tyres on the shelf right now, ex VAT. Updates with every sale and delivery.</span>
            </div>
            <Link className="btn sm ghost" href="/stock">Stock <Icon name="arrowRight" size={14} /></Link>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
            <div>
              <div className="small muted" style={{ fontWeight: 650 }}>Total stock value</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--display)" }}><CountUp value={stockCost} format={(n) => money(n)} /></div>
              <div className="small muted">What you paid for the tyres you hold</div>
            </div>
            <div>
              <div className="small muted" style={{ fontWeight: 650 }}>Potential sale value</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--display)", color: "var(--purple-ink)" }}><CountUp value={stockSale} format={(n) => money(n)} /></div>
              <div className="small muted">If all of it sold at your list prices. Not yet earned.</div>
            </div>
            <div>
              <div className="small muted" style={{ fontWeight: 650 }}>Potential gross margin</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--display)", color: "var(--teal-ink)" }}><CountUp value={stockSale - stockCost} format={(n) => money(n)} /></div>
              <div className="small muted">{stockSale ? Math.round(((stockSale - stockCost) / stockSale) * 100) : 0}% of sale value, indicative only</div>
            </div>
          </div>
        </Card>
      )}

      <div className="split-3">
        <div className="grid" style={{ gap: 16 }}>
          {/* Revenue */}
          <Card className="rise">
            <div className="card-head">
              <div>
                <h2>Revenue</h2>
                <div className="sub">{isDemo ? "Daily takings, demo figures" : "Daily takings, inc VAT"}</div>
              </div>
              <Segmented value={range} options={["7 days", "30 days"]} onChange={setRange} />
            </div>
            <div className="row" style={{ gap: 26, marginBottom: 12 }}>
              <div>
                <div className="small muted">Total</div>
                <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 22 }}>
                  <CountUp value={series.reduce((s, d) => s + d.value, 0)} format={(n) => money(n)} />
                </div>
              </div>
              <div>
                <div className="small muted">Daily average</div>
                <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 22 }}>
                  <CountUp value={series.reduce((s, d) => s + d.value, 0) / series.length} format={(n) => money(n)} />
                </div>
              </div>
            </div>
            <AreaChart key={range} data={series.map((d) => d.value)} labels={series.map((d) => fmtDate(d.day, { day: "numeric", month: "short" }))} format={(n) => money(n)} />
          </Card>

          {/* AI Sales Manager */}
          <Card className="ai rise">
            <div className="card-head">
              <div>
                <div className="ai-tag">
                  <Icon name="sparkles" size={12} /> AI Sales Manager
                </div>
                <h2 style={{ marginTop: 8 }}>Quotes worth chasing today</h2>
              </div>
              <Link href="/quotes" className="btn sm ghost">
                All quotes <Icon name="arrowRight" size={14} />
              </Link>
            </div>
            {followUps.length === 0 && <div className="small muted">All caught up. No quotes need a follow-up.</div>}
            <div className="grid stagger" style={{ gap: 10 }}>
              {followUps.map((q) => {
                const c = cust(q.customerId);
                const v = veh(q.vehicleId);
                const t = quoteTotals(q);
                const first = c?.name.split(" ")[0] ?? "there";
                return (
                  <div key={q.id} className="card" style={{ padding: 14, boxShadow: "none" }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <div className="row">
                        <b>{c?.name}</b>
                        <Badge tone={q.status === "Follow-up" ? "amber" : "purple"} dot>
                          {q.number} · {q.status}
                        </Badge>
                      </div>
                      <b className="num">{money(t.total)}</b>
                    </div>
                    <div className="small muted" style={{ margin: "8px 0 12px", lineHeight: 1.6 }}>
                      Suggested text: “Hi {c?.type === "Business" ? "team" : first}, just checking you got our quote for {v?.reg}. We can fit it this week. Reply YES to book.”
                    </div>
                    <div className="row wrap">
                      <button
                        className="btn sm primary"
                        onClick={() => {
                          setQuoteStatus(q.id, "Follow-up");
                          setDismissed((d) => [...d, q.id]);
                          toast(`Follow-up approved for ${c?.name} ${isDemo ? "(demo, nothing sent)" : "(PitFlow doesn't send it for you yet)"}`, "send");
                        }}
                      >
                        <Icon name="check" size={14} /> Approve
                      </button>
                      <button className="btn sm" onClick={() => setDismissed((d) => [...d, q.id])}>
                        Not now
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="small muted" style={{ marginTop: 12 }}>
              PitFlow never contacts a customer without your approval.
            </div>
          </Card>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          {/* Daily owner report */}
          {can.profit && <Card className="rise">
            <div className="card-head">
              <div>
                <h2>Daily owner report</h2>
                <div className="sub">What needs your eye today</div>
              </div>
              <span className="badge t-teal"><span className="live" /> Live</span>
            </div>
            <div className="grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8, marginBottom: 12 }}>
              {[
                ["Takings", money(day.total)],
                ["Profit", money(day.profit)],
                ["Margin", `${day.net ? Math.round((day.profit / day.net) * 100) : 0}%`],
              ].map(([k, v]) => (
                <div key={k} style={{ padding: 10, borderRadius: 12, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
                  <div className="small muted">{k}</div>
                  <div className="num" style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 17 }}>{v}</div>
                </div>
              ))}
            </div>
            {[
              ...lowMarginSales.map((x) => ({ tone: "red", text: `${x.number} sold at ${Math.round(saleTotals(x).marginPct)}% margin by ${x.staff}`, href: `/sales?id=${x.id}` })),
              ...costRises.slice(0, 2).map(({ l, p }) => ({ tone: "amber", text: `${p.supplier} raised the cost of ${db.stock.find((x) => x.id === l.stockId)?.size} to ${money(l.cost)}`, href: "/purchases" })),
              ...(low.length ? [{ tone: "amber", text: `${low.length} tyre lines at or below reorder level`, href: "/stock" }] : []),
              ...(slow.length ? [{ tone: "grey", text: `${slow.length} lines not sold for 60+ days (${money(slow.reduce((a, x) => a + x.qty * x.cost, 0))} tied up)`, href: "/stock" }] : []),
            ].map((a, i) => (
              <Link key={i} href={a.href} className="list-item" style={{ margin: 0, width: "100%", padding: "8px 6px" }}>
                <span className={`badge t-${a.tone}`} style={{ padding: 4 }}><span className="dot" /></span>
                <span className="small" style={{ flex: 1, fontWeight: 550 }}>{a.text}</span>
                <Icon name="chevronRight" size={14} />
              </Link>
            ))}
          </Card>}

          {/* Remote management: live activity */}
          <Card className="rise">
            <div className="card-head">
              <div>
                <h2>Live activity</h2>
                <div className="sub">What your team is doing, even when you are away</div>
              </div>
            </div>
            <div className="stagger">
              {db.activity.slice(0, 6).map((a) => (
                <div key={a.id} className="row" style={{ padding: "8px 0", alignItems: "flex-start" }}>
                  <span style={{ width: 28, height: 28, borderRadius: 9, display: "grid", placeItems: "center", background: a.icon === "alert" ? "var(--red-soft)" : "var(--purple-soft)", color: a.icon === "alert" ? "var(--red-ink)" : "var(--purple-ink)", flexShrink: 0 }}>
                    <Icon name={a.icon} size={14} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div className="small" style={{ fontWeight: 550 }}>{a.text}</div>
                    <div className="small muted">{a.who} · {a.at}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Today */}
          <Card className="rise">
            <div className="card-head">
              <div>
                <h2>Today in the workshop</h2>
                <div className="sub">
                  {todays.length} bookings across {BAYS.length} bays
                </div>
              </div>
              <Link href="/bookings" className="btn sm ghost icon" aria-label="Open bookings">
                <Icon name="arrowRight" size={15} />
              </Link>
            </div>
            <div style={{ position: "relative", paddingLeft: 18 }}>
              <div style={{ position: "absolute", left: 5, top: 6, bottom: 6, width: 2, background: "var(--border)", borderRadius: 2 }} />
              {todays.map((b) => {
                const v = veh(b.vehicleId);
                const now = b.start <= nowMins && nowMins < b.start + b.duration;
                const tone = b.status === "Done" ? "var(--teal)" : b.status === "In progress" || now ? "var(--purple)" : "var(--border-strong)";
                return (
                  <div key={b.id} style={{ position: "relative", padding: "8px 0" }}>
                    <span style={{ position: "absolute", left: -18, top: 13, width: 12, height: 12, borderRadius: 9, background: tone, boxShadow: "0 0 0 3px var(--surface)" }} />
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <b className="num">{fmtTime(b.start)}</b>
                      <Badge tone={b.status === "Done" ? "teal" : b.status === "In progress" ? "purple" : "grey"}>{b.status}</Badge>
                    </div>
                    <div className="small" style={{ fontWeight: 600 }}>{b.service}</div>
                    <div className="small muted">
                      {v?.reg} · {cust(b.customerId)?.name} · {BAYS[b.bay]}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Tasks */}
          <Card className="rise">
            <div className="card-head">
              <h2>Tasks</h2>
              <span className="sub">
                {db.tasks.filter((t) => !t.done).length} open
              </span>
            </div>
            {db.tasks.map((t) => (
              <div key={t.id} className="row" style={{ padding: "9px 0", borderTop: "1px solid var(--border)", alignItems: "flex-start" }}>
                <button className={`check ${t.done ? "on" : ""}`} onClick={() => toggleTask(t.id)} aria-label={t.done ? "Mark not done" : "Mark done"}>
                  {t.done && <Icon name="check" size={13} stroke={3} />}
                </button>
                <span className={`small ${t.done ? "strike" : ""}`} style={{ flex: 1, fontWeight: 550 }}>
                  {t.href && !t.done ? (
                    <Link href={t.href} style={{ textDecoration: "none" }}>
                      {t.text}
                    </Link>
                  ) : (
                    t.text
                  )}
                </span>
                <Badge tone={t.due === "Today" ? "red" : t.due === "Tomorrow" ? "amber" : "teal"}>{t.due}</Badge>
              </div>
            ))}
          </Card>

          {/* Low stock */}
          <Card className="rise">
            <div className="card-head">
              <h2>Running low</h2>
              <Link href="/stock" className="btn sm ghost">
                Stock <Icon name="arrowRight" size={14} />
              </Link>
            </div>
            {low.slice(0, 4).map((s) => {
              const pct = Math.min(100, (s.qty / (s.reorderAt * 2)) * 100);
              return (
                <div key={s.id} style={{ padding: "8px 0" }}>
                  <div className="row small" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                    <span>
                      <b>{s.size}</b> <span className="muted">{s.brand}</span>
                    </span>
                    <span className="num" style={{ fontWeight: 700, color: s.qty < s.reorderAt / 2 ? "var(--red-ink)" : "var(--amber-ink)" }}>
                      {s.qty} left
                    </span>
                  </div>
                  <div className="meter">
                    <i style={{ width: `${pct}%`, background: s.qty < s.reorderAt / 2 ? "var(--red)" : "var(--amber)" }} />
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      </div>
    </div>
  );
}
