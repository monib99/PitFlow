"use client";

/*
  The PitFlow demo "database": React state saved in this browser only
  (localStorage). Nothing leaves the browser. Replace with Supabase later.
*/

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DB, Booking, Customer, Purchase, Quote, QuoteStatus, Sale, Vehicle, fmtTime, nowMinutes, seed, uid } from "./data";

const KEY = "pitflow-demo-v2";

type Store = {
  db: DB;
  addCustomer: (c: Customer, v?: Vehicle) => void;
  addVehicle: (v: Vehicle) => void;
  saveQuote: (q: Quote) => void;
  setQuoteStatus: (id: string, status: QuoteStatus) => void;
  adjustStock: (id: string, delta: number) => void;
  addBooking: (b: Booking) => void;
  updateBooking: (id: string, patch: Partial<Booking>) => void;
  toggleTask: (id: string) => void;
  addSale: (s: Sale) => void;
  addPurchase: (p: Purchase) => void;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

export function StoreProvider({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const [db, setDb] = useState<DB | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    let initial: DB | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) initial = JSON.parse(raw) as DB;
    } catch {
      initial = null;
    }
    setDb(initial ?? seed());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!db || !loaded.current) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* storage may be unavailable; the demo still works for this visit */
    }
  }, [db]);

  const update = useCallback((fn: (d: DB) => DB) => setDb((d) => (d ? fn(d) : d)), []);

  const store = useMemo<Store | null>(() => {
    if (!db) return null;
    return {
      db,
      addCustomer: (c, v) => update((d) => ({ ...d, customers: [c, ...d.customers], vehicles: v ? [v, ...d.vehicles] : d.vehicles })),
      addVehicle: (v) => update((d) => ({ ...d, vehicles: [v, ...d.vehicles] })),
      saveQuote: (q) =>
        update((d) => ({ ...d, quotes: d.quotes.some((x) => x.id === q.id) ? d.quotes.map((x) => (x.id === q.id ? q : x)) : [q, ...d.quotes] })),
      setQuoteStatus: (id, status) => update((d) => ({ ...d, quotes: d.quotes.map((q) => (q.id === id ? { ...q, status } : q)) })),
      adjustStock: (id, delta) => update((d) => ({ ...d, stock: d.stock.map((s) => (s.id === id ? { ...s, qty: Math.max(0, s.qty + delta) } : s)) })),
      addBooking: (b) => update((d) => ({ ...d, bookings: [...d.bookings, b] })),
      updateBooking: (id, patch) => update((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      toggleTask: (id) => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
      addSale: (sale) =>
        update((d) => ({
          ...d,
          sales: [sale, ...d.sales],
          stock: d.stock.map((st) => {
            const used = sale.lines.filter((l) => l.stockId === st.id).reduce((n, l) => n + l.qty, 0);
            return used ? { ...st, qty: Math.max(0, st.qty - used), lastSold: sale.date } : st;
          }),
          activity: [{ id: uid("a"), who: sale.staff, text: `Invoice ${sale.number} raised`, at: fmtTime(nowMinutes()), icon: "pound" }, ...d.activity],
        })),
      addPurchase: (pu) =>
        update((d) => ({
          ...d,
          purchases: [pu, ...d.purchases],
          stock: d.stock.map((st) => {
            const ls = pu.lines.filter((l) => l.stockId === st.id);
            if (!ls.length) return st;
            return { ...st, qty: st.qty + ls.reduce((n, l) => n + l.qty, 0), cost: ls[ls.length - 1].cost };
          }),
          activity: [{ id: uid("a"), who: "You (owner)", text: `Approved supplier invoice ${pu.ref} from ${pu.supplier}`, at: fmtTime(nowMinutes()), icon: "stock" }, ...d.activity],
        })),
      reset: () => setDb(seed()),
    };
  }, [db, update]);

  if (!store) return <>{fallback ?? null}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
