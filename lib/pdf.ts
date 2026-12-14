/*
  PDF documents made in the browser: customer invoices (and credit notes) and
  supplier purchase records. Nothing is uploaded; the file is downloaded or
  handed to the phone's share sheet.
*/

import type { jsPDF as JsPDF } from "jspdf";
import { Business, Customer, DB, Purchase, Sale, fmtDate, fmtTime, money, payLabel, saleTotals } from "./data";

const PURPLE: [number, number, number] = [99, 91, 255];
const INK: [number, number, number] = [23, 25, 35];
const MUTED: [number, number, number] = [110, 114, 130];

async function newDoc(): Promise<JsPDF> {
  const { jsPDF } = await import("jspdf");
  return new jsPDF({ unit: "mm", format: "a4" });
}

export function business(db: DB, fallbackName: string): Business {
  const b = db.settings.find((x) => x.id === "business");
  return { id: "business", name: b?.name || fallbackName, address: b?.address ?? "", phone: b?.phone ?? "", email: b?.email ?? "", vatNo: b?.vatNo ?? "", bankName: b?.bankName ?? "", sortCode: b?.sortCode ?? "", accountNo: b?.accountNo ?? "", terms: b?.terms ?? "" };
}

function header(doc: JsPDF, b: Business, title: string, number: string, date: string) {
  doc.setFillColor(...PURPLE);
  doc.rect(0, 0, 210, 6, "F");
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(b.name, 18, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const lines = [b.address, [b.phone, b.email].filter(Boolean).join("  ·  "), b.vatNo ? `VAT no. ${b.vatNo}` : ""].filter(Boolean);
  lines.forEach((l, i) => doc.text(l, 18, 28 + i * 4.5));
  doc.setTextColor(...PURPLE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(title, 192, 22, { align: "right" });
  doc.setTextColor(...INK);
  doc.setFontSize(10);
  doc.text(number, 192, 29, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text(date, 192, 34, { align: "right" });
}

type Row = { label: string; qty: number; unit: number };

function table(doc: JsPDF, rows: Row[], top: number): number {
  doc.setFillColor(244, 244, 250);
  doc.rect(18, top, 174, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("Description", 21, top + 5.4);
  doc.text("Qty", 128, top + 5.4, { align: "right" });
  doc.text("Unit (ex VAT)", 160, top + 5.4, { align: "right" });
  doc.text("Amount", 189, top + 5.4, { align: "right" });
  let y = top + 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  for (const r of rows) {
    const label = doc.splitTextToSize(r.label, 95) as string[];
    doc.text(label, 21, y);
    doc.text(String(r.qty), 128, y, { align: "right" });
    doc.text(money(r.unit, 2), 160, y, { align: "right" });
    doc.text(money(r.qty * r.unit, 2), 189, y, { align: "right" });
    y += 5 * label.length + 3;
    doc.setDrawColor(230, 230, 238);
    doc.line(18, y - 4, 192, y - 4);
  }
  return y;
}

function totalsBlock(doc: JsPDF, y: number, items: [string, string, boolean?][]) {
  items.forEach(([label, value, strong], i) => {
    doc.setFont("helvetica", strong ? "bold" : "normal");
    doc.setFontSize(strong ? 12 : 10);
    doc.setTextColor(...(strong ? INK : MUTED));
    doc.text(label, 140, y + i * 6.5);
    doc.setTextColor(...INK);
    doc.text(value, 189, y + i * 6.5, { align: "right" });
  });
  return y + items.length * 6.5;
}

function footer(doc: JsPDF, text: string) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(text, 105, 287, { align: "center" });
}

export async function invoicePdf(sale: Sale, db: DB, shopName: string): Promise<JsPDF> {
  const b = business(db, shopName);
  const c: Customer | undefined = sale.customerId ? db.customers.find((x) => x.id === sale.customerId) : undefined;
  const t = saleTotals(sale);
  const doc = await newDoc();
  const reversed = sale.status === "Refunded" || sale.status === "Cancelled";
  header(doc, b, "INVOICE", sale.number, `${fmtDate(sale.date)} · ${fmtTime(sale.time)}`);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("BILL TO", 18, 52);
  doc.setTextColor(...INK);
  doc.setFontSize(11);
  doc.text(c?.name ?? "Walk-in customer", 18, 58);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  [c?.town, c?.email, c?.phone, sale.reg ? `Vehicle: ${sale.reg}` : ""].filter(Boolean).forEach((l, i) => doc.text(String(l), 18, 63 + i * 4.5));

  let y = table(doc, sale.lines.map((l) => ({ label: l.label, qty: l.qty, unit: l.unit })), 86);
  y = totalsBlock(doc, y + 4, [
    ["Subtotal", money(t.subtotal, 2)],
    ...(t.discount > 0 ? ([[`Discount ${sale.discount}%`, `-${money(t.discount, 2)}`]] as [string, string][]) : []),
    ["VAT 20%", money(t.vat, 2)],
    ["Total", money(t.total, 2), true],
  ]);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  y += 6;
  doc.text(`Paid by: ${payLabel(sale.pay)}`, 18, y);
  if (b.bankName || b.accountNo) {
    y += 6;
    doc.setTextColor(...MUTED);
    doc.text(`Bank transfer: ${[b.bankName, b.sortCode && `sort code ${b.sortCode}`, b.accountNo && `account ${b.accountNo}`].filter(Boolean).join(", ")}. Reference: ${sale.number}`, 18, y);
  }
  if (reversed) {
    y += 10;
    doc.setTextColor(200, 40, 60);
    doc.setFont("helvetica", "bold");
    doc.text(`${sale.status?.toUpperCase()}: credit note ${sale.creditNote ?? ""} issued for ${money(t.total, 2)}`, 18, y);
  }
  footer(doc, b.terms || "Thank you for your business.");
  return doc;
}

export async function purchasePdf(p: Purchase, db: DB, shopName: string): Promise<JsPDF> {
  const b = business(db, shopName);
  const su = db.suppliers.find((x) => x.id === p.supplierId) ?? db.suppliers.find((x) => x.name === p.supplier);
  const doc = await newDoc();
  header(doc, b, "PURCHASE", p.ref, fmtDate(p.date));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("SUPPLIER", 18, 52);
  doc.setTextColor(...INK);
  doc.setFontSize(11);
  doc.text(p.supplier, 18, 58);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  [su?.contact, su?.phone, su?.email, su?.accountNo ? `Our account: ${su.accountNo}` : ""].filter(Boolean).forEach((l, i) => doc.text(String(l), 18, 63 + i * 4.5));
  const rows = p.lines.map((l) => {
    const st = db.stock.find((s) => s.id === l.stockId);
    return { label: st ? `${st.brand} ${st.pattern} ${st.size}` : l.stockId, qty: l.qty, unit: l.cost };
  });
  let y = table(doc, rows, 86);
  const net = rows.reduce((a, r) => a + r.qty * r.unit, 0);
  y = totalsBlock(doc, y + 4, [
    ["Tyres", String(rows.reduce((a, r) => a + r.qty, 0))],
    ["Net", money(net, 2)],
    ["VAT 20%", money(net * 0.2, 2)],
    ["Total", money(net * 1.2, 2), true],
  ]);
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`Entered: ${p.source === "Scanned" ? "scanned from the supplier's invoice" : "typed in"}${p.receivedBy ? `, received by ${p.receivedBy}` : ""}. Stock was increased when this was approved.`, 18, y + 8);
  footer(doc, `Purchase record kept by ${b.name}. The supplier's own invoice is the legal VAT document.`);
  return doc;
}

export function fileName(kind: string, ref: string) {
  return `${kind}-${ref.replace(/[^\w-]+/g, "_")}.pdf`;
}

/** Downloads the PDF. */
export function savePdf(doc: JsPDF, name: string) {
  doc.save(name);
}

/**
 * Optional email: on phones that can share files, opens the share sheet with
 * the PDF attached. Otherwise downloads the PDF and opens the email app with
 * the message filled in, so it can be attached. Returns how it was sent.
 */
export async function emailInvoice(doc: JsPDF, name: string, to: string, subject: string, body: string): Promise<"shared" | "mailto" | "cancelled"> {
  const blob = doc.output("blob");
  const file = new File([blob], name, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  if (coarse && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: subject, text: body });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  doc.save(name);
  window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return "mailto";
}

export function invoiceEmail(sale: Sale, db: DB, shopName: string) {
  const b = business(db, shopName);
  const c = sale.customerId ? db.customers.find((x) => x.id === sale.customerId) : undefined;
  const t = saleTotals(sale);
  const first = c && c.type === "Private" ? c.name.split(" ")[0] : "there";
  const bank = b.accountNo ? `\n\nTo pay by bank transfer: ${[b.bankName, b.sortCode && `sort code ${b.sortCode}`, `account ${b.accountNo}`].filter(Boolean).join(", ")}, reference ${sale.number}.` : "";
  const body = `Hi ${first},\n\nThank you for choosing ${b.name}. Your invoice ${sale.number} for ${money(t.total, 2)} (inc VAT) is attached${sale.reg ? ` for vehicle ${sale.reg}` : ""}. Paid by: ${payLabel(sale.pay)}.${bank}\n\nKind regards,\n${b.name}${b.phone ? `\n${b.phone}` : ""}${b.address ? `\n${b.address}` : ""}`;
  return { to: c?.email ?? "", subject: `Invoice ${sale.number} from ${b.name}`, body };
}
