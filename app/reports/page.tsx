"use client";

/*
  PitFlow: Reports (opens at /reports). Managers and the owner.
  Sales, purchases, expenses and stock in one place for a chosen period.
  Figures are estimates for running the business, not statutory accounts.
*/

import { useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, CountUp, Empty, PageHead, Segmented } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { PAY_METHODS, PERIODS, PRIVATE_CATEGORIES, Period, fmtDate, inRange, liveSales, money, payLabel, periodRange, saleTotals } from "@/lib/data";

export default function ReportsPage() {
  const { can } = useAuth();
  if (!can.reports) return <Card><Empty icon="alert" title="Reports are for managers and the owner" /></Card>;
  return <Reports />;
}

function Reports() {
  const { db } = useStore();
  const { can } = useAuth();
  const [period, setPeriod] = useState<Period>("This month");

  const r = useMemo(() => {
    const range = periodRange(period);
    const all = db.sales.filter((s) => inRange(s.date, range));
    const sales = liveSales(all);
    const t = sales.reduce(
      (a, s) => {
        const x = saleTotals(s);
        return { net: a.net + x.net, vat: a.vat + x.vat, total: a.total + x.total, cost: a.cost + x.cost, profit: a.profit + x.margin };
      },
      { net: 0, vat: 0, total: 0, cost: 0, profit: 0 },
    );
    const byPay = [...PAY_METHODS, "Account" as const]
      .map((m) => ({ m, n: sales.filter((s) => s.pay === m).reduce((a, s) => a + saleTotals(s).total, 0), c: sales.filter((s) => s.pay === m).length }))
      .filter((x) => x.c > 0);
    const reversed = all.filter((s) => (s.status ?? "Completed") !== "Completed");
    const purchases = db.purchases.filter((p) => inRange(p.date, range));
    const bought = purchases.reduce((a, p) => a + p.lines.reduce((b, l) => b + l.qty * l.cost, 0), 0);
    const expenses = db.expenses.filter((e) => inRange(e.date, range) && (can.wages || !PRIVATE_CATEGORIES.includes(e.category)));
    const spent = expenses.reduce((a, e) => a + e.amount, 0);
    const tyres = new Map<string, { label: string; qty: number; net: number }>();
    sales.forEach((s) =>
      s.lines.filter((l) => l.kind === "tyre").forEach((l) => {
        const k = l.stockId ?? l.label;
        const cur = tyres.get(k) ?? { label: l.label, qty: 0, net: 0 };
        tyres.set(k, { ...cur, qty: cur.qty + l.qty, net: cur.net + l.qty * l.unit });
      }),
    );
    const top = Array.from(tyres.values()).sort((a, b) => b.qty - a.qty).slice(0, 6);
    return { range, sales, t, byPay, reversed, purchases, bought, expenses, spent, top };
  }, [db, period, can.wages]);

  const stockCost = db.stock.reduce((s, x) => s + x.qty * x.cost, 0);
  const stockSale = db.stock.reduce((s, x) => s + x.qty * x.price, 0);
  const net = r.t.profit - r.spent;

  function csv() {
    const rows = [["Invoice", "Date", "Customer", "Payment", "Status", "Net", "VAT", "Total", "Profit"]];
    db.sales
      .filter((s) => inRange(s.date, r.range))
      .forEach((s) => {
        const x = saleTotals(s);
        rows.push([s.number, s.date, db.customers.find((c) => c.id === s.customerId)?.name ?? "Walk-in", payLabel(s.pay), s.status ?? "Completed", x.net.toFixed(2), x.vat.toFixed(2), x.total.toFixed(2), x.margin.toFixed(2)]);
      });
    const text = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = `PitFlow-sales-${r.range[0]}-to-${r.range[1]}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <PageHead title="Reports" sub={`${fmtDate(r.range[0])} to ${fmtDate(r.range[1])}. Sales, purchases, expenses and stock in one place.`}>
        <Segmented value={period} options={PERIODS} onChange={setPeriod} />
        <button className="btn" onClick={csv}>
          <Icon name="download" /> Sales CSV
        </button>
      </PageHead>

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Sales, ex VAT</span>
          <div className="value"><CountUp value={r.t.net} format={(n) => money(n)} /></div>
          <div className="small muted">{r.sales.length} invoices · {money(r.t.total)} inc VAT</div>
        </Card>
        <Card className="kpi">
          <span className="label">Gross profit</span>
          <div className="value" style={{ color: "var(--teal-ink)" }}><CountUp value={r.t.profit} format={(n) => money(n)} /></div>
          <div className="small muted">{r.t.net ? Math.round((r.t.profit / r.t.net) * 100) : 0}% margin after tyre costs</div>
        </Card>
        <Card className="kpi">
          <span className="label">{can.wages ? "Expenses" : "Expenses (no wages)"}</span>
          <div className="value" style={{ color: "var(--amber-ink)" }}><CountUp value={r.spent} format={(n) => money(n)} /></div>
          <div className="small muted">{r.expenses.length} payments</div>
        </Card>
        <Card className="kpi">
          <span className="label">{can.wages ? "Profit after expenses" : "Profit after these expenses"}</span>
          <div className="value" style={{ color: net < 0 ? "var(--red-ink)" : "var(--purple-ink)" }}><CountUp value={net} format={(n) => (n < 0 ? `−${money(-n)}` : money(n))} /></div>
          <div className="small muted">Estimate, before tax</div>
        </Card>
      </div>

      <div className="split">
        <div className="grid" style={{ gap: 16 }}>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Profit summary</h2>
            <Line label="Sales (ex VAT)" value={r.t.net} />
            <Line label="Cost of tyres sold" value={-r.t.cost} />
            <Line label="Gross profit" value={r.t.profit} strong />
            <Line label={can.wages ? "Expenses, including wages" : "Expenses, excluding wages"} value={-r.spent} />
            <Line label="Profit after expenses" value={net} strong />
            <div className="divider" />
            <Line label="VAT charged to customers" value={r.t.vat} muted />
            <Line label="Bought from suppliers (ex VAT)" value={r.bought} muted />
            <div className="small muted" style={{ marginTop: 10 }}>
              A guide for running the shop, not your accounts. Expenses are the amounts paid. Your accountant files VAT and tax.
            </div>
          </Card>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Best-selling tyres</h2>
            {r.top.length === 0 && <div className="small muted">No tyres sold in this period.</div>}
            {r.top.map((x) => (
              <div key={x.label} className="row small" style={{ padding: "8px 0", borderTop: "1px solid var(--border)", justifyContent: "space-between" }}>
                <span style={{ fontWeight: 600 }}>{x.label}</span>
                <span className="num"><b>{x.qty}</b> <span className="muted">· {money(x.net)}</span></span>
              </div>
            ))}
          </Card>
        </div>
        <div className="grid sticky" style={{ gap: 16 }}>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>How customers paid</h2>
            {r.byPay.length === 0 && <div className="small muted">No sales in this period.</div>}
            {r.byPay.map((x) => (
              <div key={x.m} style={{ padding: "7px 0" }}>
                <div className="row small" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontWeight: 600 }}>{payLabel(x.m)} <span className="muted">({x.c})</span></span>
                  <span className="num">{money(x.n)}</span>
                </div>
                <div className="meter"><i style={{ width: `${(x.n / Math.max(1, r.t.total)) * 100}%` }} /></div>
              </div>
            ))}
            {r.reversed.length > 0 && (
              <div className="small" style={{ marginTop: 10 }}>
                <Badge tone="red">{r.reversed.length} refunded or cancelled</Badge> <span className="muted">not counted above</span>
              </div>
            )}
          </Card>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Stock right now</h2>
            <Line label="Stock value (cost)" value={stockCost} />
            <Line label="Potential sale value" value={stockSale} />
            <Line label="Potential gross margin" value={stockSale - stockCost} strong />
            <div className="small muted" style={{ marginTop: 8 }}>Potential, not earned. Ex VAT.</div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Line({ label, value, strong, muted }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", padding: "7px 0", borderTop: strong ? "1px solid var(--border)" : undefined }}>
      <span className={muted ? "small muted" : "small"} style={{ fontWeight: strong ? 750 : 500 }}>{label}</span>
      <span className="num" style={{ fontWeight: strong ? 800 : 600, color: value < 0 ? "var(--red-ink)" : undefined }}>{value < 0 ? `−${money(-value)}` : money(value)}</span>
    </div>
  );
}
