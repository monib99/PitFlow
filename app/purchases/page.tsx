"use client";

/*
  PitFlow: Purchases (opens at /purchases)
  Book in a supplier invoice: check the lines, approve, and stock goes up.
  Reading a photographed invoice is NOT connected yet. The demo shop pretends, with
  example lines; real shops type the invoice in, so nothing made up reaches their stock.
*/

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, CountUp, PageHead, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Empty } from "@/components/ui";
import { useQuery } from "@/lib/query";
import { Purchase, PurchaseLine, SUPPLIERS, daysFromToday, daysUntil, fmtDate, money, uid } from "@/lib/data";
import { TyreForm } from "@/components/TyreForm";
import { fileName, purchasePdf, savePdf } from "@/lib/pdf";

type Draft = { supplier: string; supplierId?: string; ref: string; date: string; lines: PurchaseLine[]; source: "Scanned" | "Typed" };

export default function PurchasesPage() {
  const { can } = useAuth();
  if (!can.purchases) return <Card><Empty icon="alert" title="Purchases are for managers">Ask your super admin if you need access.</Empty></Card>;
  return <Purchases />;
}

function Purchases() {
  const { db, addPurchase } = useStore();
  const { shopName, isDemo } = useAuth();
  const toast = useToast();
  const query = useQuery();
  const [stage, setStage] = useState<"idle" | "reading" | "review">("idle");
  const [image, setImage] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const total = (p: { lines: PurchaseLine[] }) => p.lines.reduce((a, l) => a + l.qty * l.cost, 0);
  const month = db.purchases.filter((p) => daysUntil(p.date) > -30);
  const rises = db.purchases.flatMap((p) => p.lines).filter((l) => (db.supplierPrices.find((x) => x.stockId === l.stockId && x.supplier === SUPPLIERS[0])?.cost ?? Infinity) < l.cost).length;

  function exampleDraft(source: Draft["source"]): Draft {
    const low = db.stock.filter((s) => s.qty <= s.reorderAt).slice(0, 3);
    const pick = low.length ? low : db.stock.slice(0, 2);
    return {
      supplier: db.suppliers[0]?.name ?? SUPPLIERS[0],
      supplierId: db.suppliers[0]?.id,
      ref: source === "Scanned" ? `MTS-${88413 + db.purchases.length}` : "",
      date: daysFromToday(0),
      source,
      lines: pick.map((s, i) => ({ stockId: s.id, qty: s.reorderAt * 2 - s.qty > 0 ? s.reorderAt * 2 - s.qty : 4, cost: i === 0 ? Math.round(s.cost * 1.06) : s.cost })),
    };
  }

  function blankDraft(): Draft {
    return { supplier: "", ref: "", date: daysFromToday(0), source: "Typed", lines: [] };
  }

  function onFile(f: File | undefined) {
    if (!f) return;
    if (f.type.startsWith("image/")) {
      const r = new FileReader();
      r.onload = () => setImage(String(r.result));
      r.readAsDataURL(f);
    } else setImage(null);
    setStage("reading");
    setTimeout(() => {
      setDraft(exampleDraft("Scanned"));
      setStage("review");
    }, 1700);
  }

  useEffect(() => {
    if (query.get("scan")) document.getElementById("pf-scan")?.scrollIntoView({ behavior: "smooth" });
  }, [query]);

  const compare = useMemo(() => {
    const low = db.stock.filter((s) => s.qty <= s.reorderAt);
    return low.map((s) => {
      const prices = SUPPLIERS.map((sup) => db.supplierPrices.find((p) => p.stockId === s.id && p.supplier === sup)?.cost ?? null);
      const valid = prices.filter((x): x is number => x !== null);
      return { s, prices, best: Math.min(...valid), worst: Math.max(...valid) };
    });
  }, [db.stock, db.supplierPrices]);

  return (
    <>
      <PageHead title="Purchases" sub={isDemo ? "Snap a supplier invoice instead of typing it. Stock and tyre costs update when you approve it." : "Book in supplier invoices. Stock and tyre costs update when you approve one."} />

      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Bought in the last 30 days</span>
          <div className="value"><CountUp value={month.reduce((a, p) => a + total(p), 0)} format={(n) => money(n)} /></div>
          <div className="small muted">Ex VAT, {month.length} invoices</div>
        </Card>
        <Card className="kpi">
          <span className="label">Tyres received</span>
          <div className="value"><CountUp value={month.flatMap((p) => p.lines).reduce((a, l) => a + l.qty, 0)} /></div>
          <div className="small muted">Added to stock on approval</div>
        </Card>
        {isDemo && (
          <>
            <Card className="kpi">
              <span className="label">Invoices scanned</span>
              <div className="value"><CountUp value={db.purchases.filter((p) => p.source === "Scanned").length} /></div>
              <div className="small muted">vs {db.purchases.filter((p) => p.source === "Typed").length} typed by hand</div>
            </Card>
            <Card className="kpi">
              <span className="label">Cost rises spotted</span>
              <div className="value" style={{ color: rises ? "var(--amber-ink)" : undefined }}><CountUp value={rises} /></div>
              <div className="small muted">Supplier charged more than before</div>
            </Card>
          </>
        )}
      </div>

      <div className="split">
        <div className="grid" style={{ gap: 16 }}>
          <Card className="ai rise">
            <div id="pf-scan" className="card-head">
              <div>
                {isDemo && <span className="ai-tag"><Icon name="sparkles" size={12} /> Paper to digital</span>}
                <h2 style={{ marginTop: isDemo ? 8 : 0 }}>{isDemo ? "Scan a supplier invoice" : "Book in a supplier invoice"}</h2>
              </div>
            </div>

            {stage === "idle" && !isDemo && (
              <div className="row wrap" style={{ justifyContent: "space-between" }}>
                <span className="small muted">Type in what was delivered. Reading a photo of the invoice is coming later.</span>
                <button className="btn primary" onClick={() => { setDraft(blankDraft()); setStage("review"); }}>
                  <Icon name="plus" size={15} /> New supplier invoice
                </button>
              </div>
            )}
            {stage === "idle" && isDemo && (
              <>
                <label
                  htmlFor="pf-file"
                  className="option"
                  style={{ flexDirection: "column", padding: 28, borderStyle: "dashed", borderWidth: 2, textAlign: "center", gap: 8 }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    onFile(e.dataTransfer.files[0]);
                  }}
                >
                  <span style={{ width: 54, height: 54, borderRadius: 16, display: "grid", placeItems: "center", background: "var(--purple)", color: "#fff" }}>
                    <Icon name="camera" size={24} />
                  </span>
                  <b>Take a photo or drop the invoice here</b>
                  <span className="small muted">Photo or PDF. Nothing is uploaded anywhere in this demo.</span>
                </label>
                <input id="pf-file" type="file" accept="image/*,application/pdf" capture="environment" style={{ display: "none" }} onChange={(e) => onFile(e.target.files?.[0])} />
                <div className="row wrap" style={{ marginTop: 12, justifyContent: "space-between" }}>
                  <button className="btn sm ghost" onClick={() => { setDraft(exampleDraft("Typed")); setStage("review"); }}>
                    Type it in instead
                  </button>
                  <button className="btn sm" onClick={() => onFile(new File([""], "example.pdf", { type: "application/pdf" }))}>
                    Try with an example invoice
                  </button>
                </div>
              </>
            )}

            {stage === "reading" && (
              <div className="grid" style={{ gap: 10 }}>
                <div className="row" style={{ gap: 12 }}>
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt="Invoice photo" style={{ width: 72, height: 96, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)" }} />
                  ) : (
                    <span className="skeleton" style={{ width: 72, height: 96 }} />
                  )}
                  <div style={{ flex: 1 }}>
                    <b className="typing">Reading the invoice</b>
                    <div className="small muted">Finding supplier, tyre sizes, quantities and prices</div>
                  </div>
                </div>
                <div className="skeleton" style={{ height: 14 }} />
                <div className="skeleton" style={{ height: 14, width: "80%" }} />
                <div className="skeleton" style={{ height: 14, width: "60%" }} />
              </div>
            )}

            {stage === "review" && draft && (
              <Review
                draft={draft}
                setDraft={setDraft}
                onCancel={() => { setStage("idle"); setDraft(null); setImage(null); }}
                onApprove={() => {
                  const ref = draft.ref.trim() || `Manual-${db.purchases.length + 1}`;
                  const dupe = db.purchases.find((x) => x.supplier === draft.supplier && x.ref.toLowerCase() === ref.toLowerCase());
                  if (dupe) {
                    toast(`${ref} from ${draft.supplier} is already booked in. Stock was not added twice.`, "alert");
                    return;
                  }
                  const p: Purchase = { id: uid("p"), ...draft, ref };
                  addPurchase(p);
                  toast(`Approved: ${draft.lines.reduce((a, l) => a + l.qty, 0)} tyres added to stock`, "stock");
                  setStage("idle");
                  setDraft(null);
                  setImage(null);
                }}
              />
            )}
          </Card>

          <Card className="rise">
            <div className="card-head">
              <h2>Supplier invoices</h2>
              <span className="sub">{db.purchases.length} on file</span>
            </div>
            {db.purchases.map((p) => (
              <div key={p.id} className="row" style={{ padding: "11px 0", borderTop: "1px solid var(--border)" }}>
                <span className={`badge ${p.source === "Scanned" ? "t-purple" : "t-grey"}`} style={{ padding: 7, borderRadius: 10 }}>
                  <Icon name={p.source === "Scanned" ? "scan" : "quote"} size={15} />
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{p.supplier}</div>
                  <div className="small muted">
                    {p.ref} · {fmtDate(p.date, { day: "numeric", month: "short" })} · {p.lines.reduce((a, l) => a + l.qty, 0)} tyres
                  </div>
                </div>
                <b className="num">{money(total(p), 2)}</b>
                <button
                  className="btn sm icon"
                  aria-label={`Download ${p.ref} as PDF`}
                  title="Download PDF"
                  onClick={async () => {
                    try {
                      savePdf(await purchasePdf(p, db, shopName), fileName("Purchase", p.ref));
                    } catch {
                      toast("Could not make the PDF", "alert");
                    }
                  }}
                >
                  <Icon name="download" size={15} />
                </button>
              </div>
            ))}
          </Card>
        </div>

        {isDemo && <Card className="rise sticky">
          <div className="card-head">
            <div>
              <h2>Compare suppliers</h2>
              <div className="sub">Cost per tyre for lines you need to reorder, ex VAT (example prices)</div>
            </div>
          </div>
          {compare.length === 0 && <div className="small muted">Nothing needs reordering right now.</div>}
          <div className="scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Tyre</th>
                  {SUPPLIERS.map((s) => (
                    <th key={s} className="r" style={{ whiteSpace: "normal", minWidth: 90 }}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {compare.map(({ s, prices, best }) => (
                  <tr key={s.id}>
                    <td>
                      <b className="num">{s.size}</b>
                      <div className="small muted">{s.brand}</div>
                    </td>
                    {prices.map((p, i) => (
                      <td key={i} className="r num">
                        {p === null ? (
                          <span className="muted">n/a</span>
                        ) : p === best ? (
                          <Badge tone="teal">{money(p, 2)}</Badge>
                        ) : (
                          <span className="muted">{money(p, 2)}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {compare.length > 0 && (
            <div className="small" style={{ marginTop: 12, padding: 12, borderRadius: 12, background: "var(--teal-soft)", color: "var(--teal-ink)", fontWeight: 600 }}>
              Buying each line from the cheapest supplier saves about{" "}
              {money(compare.reduce((a, c) => a + (c.worst - c.best) * Math.max(4, c.s.reorderAt * 2 - c.s.qty), 0))} against the dearest on this reorder.
            </div>
          )}
        </Card>}
      </div>
    </>
  );
}

function Review({ draft, setDraft, onCancel, onApprove }: { draft: Draft; setDraft: (d: Draft) => void; onCancel: () => void; onApprove: () => void }) {
  const { db } = useStore();
  const [newTyre, setNewTyre] = useState(false);
  const addLine = (s: { id: string; cost: number }) => setDraft({ ...draft, lines: [...draft.lines, { stockId: s.id, qty: 4, cost: s.cost }] });
  const setLine = (i: number, patch: Partial<PurchaseLine>) => setDraft({ ...draft, lines: draft.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const sum = draft.lines.reduce((a, l) => a + l.qty * l.cost, 0);
  return (
    <div className="rise">
      {draft.source === "Scanned" && (
        <div className="small" style={{ padding: 10, borderRadius: 10, background: "var(--amber-soft)", color: "var(--amber-ink)", fontWeight: 600, marginBottom: 12 }}>
          Demo: invoice reading is not connected yet, so these lines are examples. Check every line before you approve.
        </div>
      )}
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <div className="field">
          <label htmlFor="ps">Supplier</label>
          <select
            id="ps"
            className="input"
            value={draft.supplierId ?? ""}
            onChange={(e) => {
              const su = db.suppliers.find((x) => x.id === e.target.value);
              if (su) setDraft({ ...draft, supplier: su.name, supplierId: su.id });
            }}
          >
            {!draft.supplierId && <option value="">{draft.supplier || "Pick a supplier"}</option>}
            {db.suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {db.suppliers.length === 0 && <span className="small muted">Add your wholesalers on the <Link href="/suppliers">Suppliers page</Link> first.</span>}
        </div>
        <div className="field">
          <label htmlFor="pr">Invoice number</label>
          <input id="pr" className="input" value={draft.ref} onChange={(e) => setDraft({ ...draft, ref: e.target.value })} />
        </div>
      </div>
      {draft.lines.map((l, i) => {
        const st = db.stock.find((s) => s.id === l.stockId);
        const rise = st && l.cost > st.cost;
        return (
          <div key={i} style={{ padding: "10px 0", borderTop: "1px dashed var(--border)" }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <select className="input" style={{ flex: "1 1 220px" }} value={l.stockId} onChange={(e) => setLine(i, { stockId: e.target.value })} aria-label="Tyre">
                {db.stock.map((s) => (
                  <option key={s.id} value={s.id}>{s.size} · {s.brand} {s.pattern}</option>
                ))}
              </select>
              <input className="input" style={{ width: 70 }} inputMode="numeric" aria-label="Quantity" value={l.qty} onChange={(e) => setLine(i, { qty: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
              <input className="input" style={{ width: 90 }} inputMode="decimal" aria-label="Cost per tyre" value={l.cost} onChange={(e) => setLine(i, { cost: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })} />
              <button className="btn icon" aria-label="Remove line" onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })}>
                <Icon name="trash" size={15} />
              </button>
            </div>
            {rise && (
              <div className="small" style={{ color: "var(--amber-ink)", fontWeight: 650, marginTop: 6 }}>
                <Icon name="alert" size={12} /> Cost up {money(l.cost - st.cost, 2)} per tyre since last time ({money(st.cost, 2)}). Check your selling price.
              </div>
            )}
          </div>
        );
      })}
      <div className="row wrap">
        <button className="btn sm ghost" disabled={!db.stock.length} onClick={() => addLine(db.stock[0])}>
          <Icon name="plus" size={14} /> Add line
        </button>
        <button className="btn sm ghost" onClick={() => setNewTyre(true)}>
          <Icon name="tyre" size={14} /> A tyre you haven&apos;t stocked before
        </button>
      </div>
      {newTyre && <TyreForm askQty={false} onClose={() => setNewTyre(false)} onSaved={addLine} />}
      <div className="row wrap" style={{ justifyContent: "space-between", marginTop: 14 }}>
        <span>
          <span className="muted">Invoice total ex VAT </span>
          <b className="num">{money(sum, 2)}</b>
        </span>
        <div className="row">
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={!draft.supplier || !draft.lines.length || draft.lines.some((l) => !l.qty)} onClick={onApprove}>
            <Icon name="check" size={15} /> Approve and add to stock
          </button>
        </div>
      </div>
    </div>
  );
}
