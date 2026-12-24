"use client";

/*
  PitFlow's shop data.
  - Live app: loaded from and saved to Supabase (table "records"), only for the
    signed-in person's shop, as the database's security rules allow.
  - Click-through preview (DEMO_MODE): kept in this browser only.
  A new shop starts empty. Only the demo shop is filled with made-up records.
*/

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DB, Booking, Business, Customer, Employee, Expense, Purchase, Quote, QuoteStatus, Sale, StockItem, StockMove, Supplier, Vehicle, daysFromToday, fmtTime, missingSuppliers, nextCreditNote, normalise, nowMinutes, seed, uid } from "./data";
import { DEMO_MODE, supabase } from "./supabase";
import { useAuth } from "./auth";

const KEY = "pitflow-demo-v3";
const KINDS = ["customers", "vehicles", "stock", "quotes", "bookings", "tasks", "sales", "purchases", "supplierPrices", "activity", "movements", "suppliers", "employees", "expenses", "settings"] as const;
/** Supabase's limit on rows per request. */
const PAGE = 1000;
type Kind = (typeof KINDS)[number];

export type SyncState = "saved" | "saving" | "error";

type Store = {
  db: DB;
  sync: SyncState;
  addCustomer: (c: Customer, v?: Vehicle) => void;
  addVehicle: (v: Vehicle) => void;
  saveQuote: (q: Quote) => void;
  setQuoteStatus: (id: string, status: QuoteStatus) => void;
  adjustStock: (id: string, delta: number) => void;
  /** Adds a tyre line, or changes the details of one. Never changes the quantity of an existing line. */
  saveStockItem: (s: StockItem) => void;
  /** Saves a completed sale, its invoice and the stock it used. Does nothing if this sale or quote was already processed. */
  completeSale: (s: Sale) => void;
  /** Refund or cancel a sale once. restock puts the tyres back on the shelf. */
  reverseSale: (id: string, status: "Refunded" | "Cancelled", restock: boolean, reason: string) => void;
  logSale: (id: string, what: string) => void;
  saveSupplier: (s: Supplier) => void;
  saveEmployee: (e: Employee) => void;
  addExpense: (e: Expense) => void;
  deleteExpense: (id: string) => void;
  saveBusiness: (b: Business) => void;
  addBooking: (b: Booking) => void;
  updateBooking: (id: string, patch: Partial<Booking>) => void;
  toggleTask: (id: string) => void;
  addPurchase: (p: Purchase) => void;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

function empty(): DB {
  return normalise({});
}

function rowId(kind: Kind, r: unknown): string {
  if (kind === "supplierPrices") {
    const p = r as { stockId: string; supplier: string };
    return `${p.stockId}|${p.supplier}`;
  }
  return (r as { id: string }).id;
}

async function loadRemote(shopId: string, canSeed: boolean): Promise<DB> {
  const sb = supabase();
  // Supabase returns at most PAGE rows at a time, so keep asking until there are no more
  const data: { kind: string; id: string; data: unknown; updated_at: string }[] = [];
  for (;;) {
    const page = await sb.from("records").select("kind, id, data, updated_at").eq("shop_id", shopId).order("kind").order("id").range(data.length, data.length + PAGE - 1);
    if (page.error) throw page.error;
    data.push(...page.data);
    if (page.data.length < PAGE) break;
  }
  data.sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0));
  if (!data.length && canSeed) {
    const db = seed();
    const rows = KINDS.flatMap((k) => (db[k] as unknown[]).map((r) => ({ shop_id: shopId, kind: k, id: rowId(k, r), data: r })));
    const { error: e2 } = await sb.from("records").insert(rows);
    if (e2) throw e2;
    return db;
  }
  const db = empty();
  for (const r of data) (db[r.kind as Kind] as unknown[] | undefined)?.push(r.data);
  // newest first where the app expects it
  db.sales.sort((a, b) => (a.date === b.date ? b.time - a.time : a.date < b.date ? 1 : -1));
  db.purchases.sort((a, b) => (a.date < b.date ? 1 : -1));
  db.movements.sort((a, b) => (a.date === b.date ? b.time - a.time : a.date < b.date ? 1 : -1));
  db.expenses.sort((a, b) => (a.date < b.date ? 1 : -1));
  return db;
}

export function StoreProvider({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const { profile, can, isDemo } = useAuth();
  const [db, setDb] = useState<DB | null>(null);
  const [sync, setSync] = useState<SyncState>("saved");
  const [failed, setFailed] = useState<string | null>(null);
  const synced = useRef<DB | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  /* load */
  useEffect(() => {
    if (DEMO_MODE) {
      let initial: DB | null = null;
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) initial = normalise(JSON.parse(raw) as Partial<DB>);
      } catch {
        initial = null;
      }
      setDb(initial ?? seed());
      return;
    }
    if (!profile.shop_id) return;
    loadRemote(profile.shop_id, isDemo && profile.role === "superadmin")
      .then((loaded) => {
        // older shops have suppliers only as names on purchases: add them to the list and save them
        const extra = missingSuppliers(loaded);
        const d = extra.length ? { ...loaded, suppliers: [...loaded.suppliers, ...extra] } : loaded;
        synced.current = extra.length ? { ...d, suppliers: loaded.suppliers } : d;
        setDb(d);
      })
      .catch((e) => setFailed(e?.message ?? "Could not load your shop data"));
  }, [profile.shop_id, profile.role, isDemo]);

  /* save: send only the records that changed */
  useEffect(() => {
    if (!db) return;
    if (DEMO_MODE) {
      try {
        localStorage.setItem(KEY, JSON.stringify(db));
      } catch {
        /* storage may be unavailable; the demo still works for this visit */
      }
      return;
    }
    const prev = synced.current;
    if (!prev || prev === db || !profile.shop_id) return;
    synced.current = db;
    const shopId = profile.shop_id;
    const now = new Date().toISOString();
    const upserts: { shop_id: string; kind: Kind; id: string; data: unknown; updated_at: string }[] = [];
    const deletes: { kind: Kind; ids: string[] }[] = [];
    for (const k of KINDS) {
      const a = prev[k] as unknown[];
      const b = db[k] as unknown[];
      if (a === b) continue;
      const before = new Set(a);
      const ids = new Set<string>();
      for (const r of b) {
        const id = rowId(k, r);
        ids.add(id);
        if (!before.has(r)) upserts.push({ shop_id: shopId, kind: k, id, data: r, updated_at: now });
      }
      const gone = a.map((r) => rowId(k, r)).filter((id) => !ids.has(id));
      if (gone.length) deletes.push({ kind: k, ids: gone });
    }
    if (!upserts.length && !deletes.length) return;
    setSync("saving");
    queue.current = queue.current.then(async () => {
      const sb = supabase();
      try {
        if (upserts.length) {
          const { error } = await sb.from("records").upsert(upserts);
          if (error) throw error;
        }
        for (const d of deletes) {
          const { error } = await sb.from("records").delete().eq("shop_id", shopId).eq("kind", d.kind).in("id", d.ids);
          if (error) throw error;
        }
        setSync("saved");
      } catch (e) {
        console.error("PitFlow save failed", e);
        setSync("error");
      }
    });
  }, [db, profile.shop_id]);

  const update = useCallback((fn: (d: DB) => DB) => setDb((d) => (d ? fn(d) : d)), []);

  const store = useMemo<Store | null>(() => {
    if (!db) return null;
    const who = DEMO_MODE ? "You (owner)" : profile.full_name || profile.email || "Team member";
    return {
      db,
      sync,
      addCustomer: (c, v) => update((d) => ({ ...d, customers: [c, ...d.customers], vehicles: v ? [v, ...d.vehicles] : d.vehicles })),
      addVehicle: (v) => update((d) => ({ ...d, vehicles: [v, ...d.vehicles] })),
      saveQuote: (q) =>
        update((d) => ({ ...d, quotes: d.quotes.some((x) => x.id === q.id) ? d.quotes.map((x) => (x.id === q.id ? q : x)) : [q, ...d.quotes] })),
      setQuoteStatus: (id, status) => update((d) => ({ ...d, quotes: d.quotes.map((q) => (q.id === id ? { ...q, status } : q)) })),
      adjustStock: (id, delta) =>
        update((d) => {
          const st = d.stock.find((s) => s.id === id);
          if (!st) return d;
          const qty = Math.max(0, st.qty + delta);
          if (qty === st.qty) return d;
          const move: StockMove = { id: uid("m"), stockId: id, date: daysFromToday(0), time: nowMinutes(), qty: qty - st.qty, reason: "Adjustment", ref: "Stock count", who };
          return { ...d, stock: d.stock.map((s) => (s.id === id ? { ...s, qty } : s)), movements: [move, ...d.movements] };
        }),
      saveStockItem: (item) =>
        update((d) => {
          if (d.stock.some((s) => s.id === item.id)) return { ...d, stock: d.stock.map((s) => (s.id === item.id ? { ...item, qty: s.qty } : s)) };
          const moves: StockMove[] = item.qty
            ? [{ id: uid("m"), stockId: item.id, date: daysFromToday(0), time: nowMinutes(), qty: item.qty, reason: "Adjustment", ref: "Opening stock", who }]
            : [];
          return { ...d, stock: [item, ...d.stock], movements: [...moves, ...d.movements] };
        }),
      addBooking: (b) => update((d) => ({ ...d, bookings: [...d.bookings, b] })),
      updateBooking: (id, patch) => update((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      toggleTask: (id) => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
      completeSale: (sale) =>
        update((d) => {
          // never process the same sale or quote twice
          if (d.sales.some((x) => x.id === sale.id || x.number === sale.number)) return d;
          if (sale.quoteId && d.sales.some((x) => x.quoteId === sale.quoteId && (x.status ?? "Completed") === "Completed")) return d;
          const at = new Date().toISOString();
          const done: Sale = { ...sale, status: "Completed", log: [...(sale.log ?? []), { at, who, what: sale.quoteId ? "Converted the quote into a sale" : "Created and completed the sale" }] };
          const moves: StockMove[] = done.lines
            .filter((l) => l.stockId)
            .map((l) => ({ id: uid("m"), stockId: l.stockId!, date: done.date, time: done.time, qty: -l.qty, reason: "Sale", ref: done.number, refId: done.id, who }));
          return {
            ...d,
            sales: [done, ...d.sales],
            quotes: done.quoteId ? d.quotes.map((q) => (q.id === done.quoteId ? { ...q, status: "Won", saleId: done.id } : q)) : d.quotes,
            movements: [...moves, ...d.movements],
            stock: d.stock.map((st) => {
              const used = done.lines.filter((l) => l.stockId === st.id).reduce((n, l) => n + l.qty, 0);
              return used ? { ...st, qty: Math.max(0, st.qty - used), lastSold: done.date } : st;
            }),
            activity: [{ id: uid("a"), who: done.staff, text: `Invoice ${done.number} raised (${done.pay.toLowerCase()})`, at: fmtTime(nowMinutes()), icon: "pound" }, ...d.activity],
          };
        }),
      reverseSale: (id, status, restock, reason) =>
        update((d) => {
          const sale = d.sales.find((x) => x.id === id);
          if (!sale || (sale.status ?? "Completed") !== "Completed") return d; // already reversed
          const creditNote = nextCreditNote(d.sales);
          const time = nowMinutes();
          const moves: StockMove[] = restock
            ? sale.lines.filter((l) => l.stockId).map((l) => ({ id: uid("m"), stockId: l.stockId!, date: daysFromToday(0), time, qty: l.qty, reason: status === "Refunded" ? "Refund" : "Cancelled sale", ref: creditNote, refId: sale.id, who }))
            : [];
          const what = `${status === "Refunded" ? "Refunded" : "Cancelled"} the sale (${creditNote})${restock ? ", tyres back in stock" : ", tyres not restocked"}${reason ? `: ${reason}` : ""}`;
          return {
            ...d,
            sales: d.sales.map((x) => (x.id === id ? { ...x, status, creditNote, log: [...(x.log ?? []), { at: new Date().toISOString(), who, what }] } : x)),
            quotes: sale.quoteId ? d.quotes.map((q) => (q.id === sale.quoteId ? { ...q, saleId: undefined } : q)) : d.quotes,
            movements: [...moves, ...d.movements],
            stock: restock
              ? d.stock.map((st) => {
                  const back = sale.lines.filter((l) => l.stockId === st.id).reduce((n, l) => n + l.qty, 0);
                  return back ? { ...st, qty: st.qty + back } : st;
                })
              : d.stock,
            activity: [{ id: uid("a"), who, text: `${sale.number} ${status.toLowerCase()} (${creditNote})`, at: fmtTime(time), icon: "alert" }, ...d.activity],
          };
        }),
      logSale: (id, what) => update((d) => ({ ...d, sales: d.sales.map((x) => (x.id === id ? { ...x, log: [...(x.log ?? []), { at: new Date().toISOString(), who, what }] } : x)) })),
      saveSupplier: (su) => update((d) => ({ ...d, suppliers: d.suppliers.some((x) => x.id === su.id) ? d.suppliers.map((x) => (x.id === su.id ? su : x)) : [...d.suppliers, su] })),
      saveEmployee: (e) => update((d) => ({ ...d, employees: d.employees.some((x) => x.id === e.id) ? d.employees.map((x) => (x.id === e.id ? e : x)) : [...d.employees, e] })),
      addExpense: (e) => update((d) => ({ ...d, expenses: [e, ...d.expenses] })),
      deleteExpense: (id) => update((d) => ({ ...d, expenses: d.expenses.filter((x) => x.id !== id) })),
      saveBusiness: (b) => update((d) => ({ ...d, settings: [b, ...d.settings.filter((x) => x.id !== b.id)] })),
      addPurchase: (pu) =>
        update((d) => ({
          ...d,
          purchases: [{ ...pu, receivedBy: who }, ...d.purchases],
          movements: [...pu.lines.map((l): StockMove => ({ id: uid("m"), stockId: l.stockId, date: pu.date, time: nowMinutes(), qty: l.qty, reason: "Purchase", ref: pu.ref, refId: pu.id, who })), ...d.movements],
          stock: d.stock.map((st) => {
            const ls = pu.lines.filter((l) => l.stockId === st.id);
            if (!ls.length) return st;
            return { ...st, qty: st.qty + ls.reduce((n, l) => n + l.qty, 0), cost: ls[ls.length - 1].cost };
          }),
          activity: [{ id: uid("a"), who, text: `Approved supplier invoice ${pu.ref} from ${pu.supplier}`, at: fmtTime(nowMinutes()), icon: "stock" }, ...d.activity],
        })),
      reset: () => {
        if (isDemo && can.delete) setDb(seed());
      },
    };
  }, [db, sync, update, profile.full_name, profile.email, can.delete, isDemo]);

  if (failed)
    return (
      <div className="splash">
        <div className="inner" style={{ maxWidth: 420, textAlign: "center", padding: 20 }}>
          <b>PitFlow could not load your shop</b>
          <span style={{ color: "var(--side-muted)", fontSize: 13 }}>{failed}</span>
          <button className="btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    );
  if (!store) return <>{fallback ?? null}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
