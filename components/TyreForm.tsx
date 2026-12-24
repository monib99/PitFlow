"use client";

/* Add a tyre line to stock, or change its details. Quantities change through sales, purchases and the +/- buttons. */

import { useState } from "react";
import { Icon } from "./brand";
import { Modal, useToast } from "./ui";
import { useStore } from "@/lib/store";
import { Season, StockItem, Tier, daysFromToday, uid } from "@/lib/data";

const same = (a: string, b: string) => a.toLowerCase().replace(/\s/g, "") === b.toLowerCase().replace(/\s/g, "");

/** askQty is off when the tyre is being added from a supplier invoice, which brings its own quantity. */
export function TyreForm({ item, askQty = true, onClose, onSaved }: { item?: StockItem; askQty?: boolean; onClose: () => void; onSaved?: (s: StockItem) => void }) {
  const { db, saveStockItem } = useStore();
  const toast = useToast();
  const [f, setF] = useState({
    size: item?.size ?? "",
    brand: item?.brand ?? "",
    pattern: item?.pattern ?? "",
    tier: item?.tier ?? ("Mid-range" as Tier),
    season: item?.season ?? ("Summer" as Season),
    qty: "0",
    reorderAt: String(item?.reorderAt ?? 4),
    cost: item ? String(item.cost) : "",
    price: item ? String(item.price) : "",
  });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const whole = (v: string) => v.replace(/\D/g, "");
  const pounds = (v: string) => v.replace(/[^\d.]/g, "");
  const cost = Number(f.cost);
  const price = Number(f.price);
  const ready = f.size.trim() && f.brand.trim() && Number(f.reorderAt) >= 1 && f.cost !== "" && cost >= 0 && price > 0;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const next: StockItem = {
      id: item?.id ?? uid("s"),
      size: f.size.trim().toUpperCase(),
      brand: f.brand.trim(),
      pattern: f.pattern.trim(),
      tier: f.tier,
      season: f.season,
      qty: item?.qty ?? (askQty ? Number(f.qty) : 0),
      reorderAt: Number(f.reorderAt),
      cost,
      price,
      // a new line starts counting "not sold for" days from the day it was added
      lastSold: item?.lastSold ?? daysFromToday(0),
    };
    if (db.stock.some((s) => s.id !== next.id && same(s.size, next.size) && same(s.brand, next.brand) && same(s.pattern, next.pattern)))
      return toast(`${next.brand} ${next.pattern} ${next.size} is already in your stock list`, "alert");
    saveStockItem(next);
    toast(item ? "Tyre updated" : askQty ? `${next.brand} ${next.size} added to stock` : `${next.brand} ${next.size} added to your tyre list`, "stock");
    onSaved?.(next);
    onClose();
  }

  const text = (id: "size" | "brand" | "pattern" | "qty" | "reorderAt" | "cost" | "price", label: string, clean: (v: string) => string = (v) => v, placeholder?: string) => (
    <div className="field">
      <label htmlFor={`ty-${id}`}>{label}</label>
      <input id={`ty-${id}`} className="input" inputMode={clean === whole ? "numeric" : clean === pounds ? "decimal" : undefined} placeholder={placeholder} value={f[id]} onChange={(e) => set({ [id]: clean(e.target.value) })} />
    </div>
  );

  return (
    <Modal title={item ? "Edit tyre" : "Add a tyre"} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          {text("size", "Size", undefined, "205/55 R16")}
          {text("brand", "Brand")}
          {text("pattern", "Pattern (optional)")}
          <div className="field">
            <label htmlFor="ty-tier">Tier</label>
            <select id="ty-tier" className="input" value={f.tier} onChange={(e) => set({ tier: e.target.value as Tier })}>
              <option>Budget</option>
              <option>Mid-range</option>
              <option>Premium</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ty-season">Season</label>
            <select id="ty-season" className="input" value={f.season} onChange={(e) => set({ season: e.target.value as Season })}>
              <option>Summer</option>
              <option>Winter</option>
              <option>All-season</option>
            </select>
          </div>
          {text("reorderAt", "Reorder when you have", whole)}
          {text("cost", "Cost per tyre, ex VAT (£)", pounds)}
          {text("price", "Selling price, ex VAT (£)", pounds)}
          {!item && askQty && text("qty", "How many you have now", whole)}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!ready}>
            <Icon name="check" size={15} /> {item ? "Save" : "Add tyre"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
