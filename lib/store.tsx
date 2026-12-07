"use client";

/*
  PitFlow's shop data.
  - Live app: loaded from and saved to Supabase (table "records"), only for the
    signed-in person's shop, as the database's security rules allow.
  - Click-through preview (DEMO_MODE): kept in this browser only.
  The first time a super admin opens an empty shop, it is filled with DEMO data.
*/

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DB, Booking, Customer, Purchase, Quote, QuoteStatus, Sale, Vehicle, fmtTime, nowMinutes, seed, uid } from "./data";
import { DEMO_MODE, supabase } from "./supabase";
import { useAuth } from "./auth";

const KEY = "pitflow-demo-v2";
const KINDS = ["customers", "vehicles", "stock", "quotes", "bookings", "tasks", "sales", "purchases", "supplierPrices", "activity"] as const;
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

function empty(): DB {
  return { sales: [], purchases: [], supplierPrices: [], activity: [], customers: [], vehicles: [], stock: [], quotes: [], bookings: [], tasks: [] };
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
  const { data, error } = await sb.from("records").select("kind, id, data").eq("shop_id", shopId).limit(10000);
  if (error) throw error;
  if (!data.length && canSeed) {
    const db = seed();
    const rows = KINDS.flatMap((k) => (db[k] as unknown[]).map((r) => ({ shop_id: shopId, kind: k, id: rowId(k, r), data: r })));
    const { error: e2 } = await sb.from("records").insert(rows);
    if (e2) throw e2;
    return db;
  }
  const db = empty();
  for (const r of data) (db[r.kind as Kind] as unknown[]).push(r.data);
  // newest first where the app expects it
  db.sales.sort((a, b) => (a.date === b.date ? b.time - a.time : a.date < b.date ? 1 : -1));
  db.purchases.sort((a, b) => (a.date < b.date ? 1 : -1));
  return db;
}

export function StoreProvider({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const { profile, can } = useAuth();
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
        if (raw) initial = JSON.parse(raw) as DB;
      } catch {
        initial = null;
      }
      setDb(initial ?? seed());
      return;
    }
    if (!profile.shop_id) return;
    loadRemote(profile.shop_id, profile.role === "superadmin")
      .then((d) => {
        synced.current = d;
        setDb(d);
      })
      .catch((e) => setFailed(e?.message ?? "Could not load your shop data"));
  }, [profile.shop_id, profile.role]);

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
          activity: [{ id: uid("a"), who, text: `Approved supplier invoice ${pu.ref} from ${pu.supplier}`, at: fmtTime(nowMinutes()), icon: "stock" }, ...d.activity],
        })),
      reset: () => {
        if (can.delete) setDb(seed());
      },
    };
  }, [db, sync, update, profile.full_name, profile.email, can.delete]);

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
