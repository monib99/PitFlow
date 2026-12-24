/*
  PitFlow demo data and shared types.
  EVERYTHING HERE IS MADE UP. Names, phone numbers, registrations and figures
  are fictional examples, not real customers or real business results.
*/

export type CustomerType = "Private" | "Business";

export type Customer = {
  id: string;
  name: string;
  type: CustomerType;
  phone: string;
  email: string;
  town: string;
  notes: string;
  since: string; // YYYY-MM-DD
};

export type Vehicle = {
  id: string;
  customerId: string;
  reg: string;
  make: string;
  model: string;
  year: number;
  tyreSize: string;
  mileage: number;
  motDue: string;
  lastVisit: string;
  tread: [number, number, number, number]; // mm: front left, front right, rear left, rear right
};

export type Tier = "Budget" | "Mid-range" | "Premium";
export type Season = "Summer" | "Winter" | "All-season";

export type StockItem = {
  id: string;
  size: string;
  brand: string;
  pattern: string;
  tier: Tier;
  season: Season;
  qty: number;
  reorderAt: number;
  cost: number; // ex VAT, per tyre (latest purchase cost)
  price: number; // ex VAT, per tyre
  lastSold: string; // YYYY-MM-DD
};

export type PayMethod = "Cash" | "Bank transfer" | "Card";
export const PAY_METHODS: PayMethod[] = ["Cash", "Bank transfer", "Card"];
/** "Account" only appears on sales recorded before December 2026. */
export type SalePay = PayMethod | "Account";

export type SaleStatus = "Completed" | "Refunded" | "Cancelled";
/** Who did what to a record, and when (ISO time). */
export type AuditEntry = { at: string; who: string; what: string };

export type Sale = {
  id: string;
  number: string; // invoice number, unique and sequential
  date: string;
  time: number; // minutes from midnight
  customerId?: string; // undefined = walk-in
  reg?: string;
  lines: QuoteLine[];
  discount?: number; // percent, carried over from a quote
  pay: SalePay;
  staff: string;
  quoteId?: string; // the quote this sale came from
  status?: SaleStatus; // missing = Completed
  creditNote?: string; // CN number when refunded or cancelled
  log?: AuditEntry[];
};

export type PurchaseLine = { stockId: string; qty: number; cost: number };
export type Purchase = {
  id: string;
  supplier: string; // supplier name, kept for older records
  supplierId?: string;
  ref: string;
  date: string;
  lines: PurchaseLine[];
  source: "Scanned" | "Typed";
  receivedBy?: string;
};

export type Supplier = { id: string; name: string; contact: string; phone: string; email: string; accountNo: string; notes: string };

/** One change to a stock quantity. qty is + for stock in, - for stock out. */
export type MoveReason = "Sale" | "Purchase" | "Refund" | "Cancelled sale" | "Adjustment";
export type StockMove = { id: string; stockId: string; date: string; time: number; qty: number; reason: MoveReason; ref: string; refId?: string; who: string };

export type Employee = { id: string; name: string; role: string; payType: "Hourly" | "Salary"; rate: number; phone: string; start: string; active: boolean };

export type ExpenseCategory = "Payroll" | "Staff" | "Utilities" | "Premises" | "Transport" | "Operational" | "Marketing" | "Other";
export const EXPENSE_CATEGORIES: ExpenseCategory[] = ["Payroll", "Staff", "Utilities", "Premises", "Transport", "Operational", "Marketing", "Other"];
/** Payroll and staff costs are only visible to the super admin. */
export const PRIVATE_CATEGORIES: ExpenseCategory[] = ["Payroll", "Staff"];
export type Expense = { id: string; date: string; amount: number; category: ExpenseCategory; description: string; method: PayMethod; employeeId?: string; addedBy: string };

/** Shown on invoices and invoice emails. */
export type Business = { id: "business"; name: string; address: string; phone: string; email: string; vatNo: string; bankName: string; sortCode: string; accountNo: string; terms: string };

export type Activity = { id: string; who: string; text: string; at: string; icon: string };

/** Names of the demo suppliers. Real suppliers live in db.suppliers. */
export const SUPPLIERS = ["Midlands Tyre Supply", "Northway Wholesale", "TyreHub Direct"];
export const STAFF = ["You (owner)", "Ali, fitter", "Dan, fitter", "Jess, front desk"];

/** Made-up supplier price list used for price comparison. */
export type SupplierPrice = { stockId: string; supplier: string; cost: number };

export type QuoteStatus = "Draft" | "Sent" | "Follow-up" | "Won" | "Lost";
export const QUOTE_STATUSES: QuoteStatus[] = ["Draft", "Sent", "Follow-up", "Won", "Lost"];

export type QuoteLine = { id: string; label: string; qty: number; unit: number; kind: "tyre" | "service"; stockId?: string; cost?: number };

export type Quote = {
  id: string;
  number: string;
  customerId: string;
  vehicleId: string;
  status: QuoteStatus;
  created: string;
  lines: QuoteLine[];
  discount: number; // percent
  note: string;
  saleId?: string; // set once the quote has been turned into a sale
};

export type BookingStatus = "Booked" | "Arrived" | "In progress" | "Done";
export type Booking = {
  id: string;
  customerId: string;
  vehicleId: string;
  date: string;
  start: number; // minutes from midnight
  duration: number; // minutes
  bay: number; // index into BAYS
  service: string;
  status: BookingStatus;
};
export const BAYS = ["Bay 1", "Bay 2", "Alignment"];

export type Task = { id: string; text: string; due: "Today" | "Tomorrow" | "This week"; done: boolean; href?: string };

export type DB = {
  sales: Sale[];
  movements: StockMove[];
  suppliers: Supplier[];
  employees: Employee[];
  expenses: Expense[];
  settings: Business[];
  purchases: Purchase[];
  supplierPrices: SupplierPrice[];
  activity: Activity[];
  customers: Customer[];
  vehicles: Vehicle[];
  stock: StockItem[];
  quotes: Quote[];
  bookings: Booking[];
  tasks: Task[];
};

/* Services a quote can include, prices ex VAT. */
export const SERVICES = [
  { key: "fit", label: "Fitting & balancing", unit: 12, perTyre: true },
  { key: "valve", label: "New valve", unit: 3, perTyre: true },
  { key: "disposal", label: "Old tyre disposal", unit: 3.5, perTyre: true },
  { key: "tpms", label: "TPMS sensor service", unit: 15, perTyre: false },
  { key: "align", label: "Wheel alignment", unit: 45, perTyre: false },
];

export const VAT = 0.2;
/** A sale under this margin (% of the price before VAT) is flagged. */
export const LOW_MARGIN = 25;

/* ---------- date helpers (local time, never UTC) ---------- */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function daysFromToday(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDay(d);
}
export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function daysUntil(s: string): number {
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((parseDay(s).getTime() - today.getTime()) / 86400000);
}
export function fmtDate(s: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return parseDay(s).toLocaleDateString("en-GB", opts);
}
export function fmtTime(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}
export function money(n: number, dp = 0): string {
  return "£" + n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /[A-Za-z]/.test(w[0] ?? ""))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}
export function uid(prefix: string): string {
  return prefix + Math.random().toString(36).slice(2, 9);
}

/** Who can be picked as the seller: the signed-in person, then the shop's team (made-up names in the demo). */
export function sellers(me: string, employees: Employee[], isDemo: boolean): string[] {
  return Array.from(new Set([me, ...(isDemo ? STAFF.slice(1) : employees.filter((e) => e.active).map((e) => e.name))]));
}

/* ---------- quote maths ---------- */
export function quoteTotals(q: Pick<Quote, "lines" | "discount">) {
  const subtotal = q.lines.reduce((s, l) => s + l.qty * l.unit, 0);
  const discount = subtotal * (q.discount / 100);
  const net = subtotal - discount;
  const vat = net * VAT;
  const total = net + vat;
  const cost = q.lines.reduce((s, l) => s + l.qty * (l.cost ?? 0), 0);
  const margin = net - cost;
  return { subtotal, discount, net, vat, total, cost, margin, marginPct: net > 0 ? (margin / net) * 100 : 0 };
}

export function lineTotals(lines: QuoteLine[]) {
  return quoteTotals({ lines, discount: 0 });
}

/** Totals for a sale, including any quote discount. */
export function saleTotals(s: Pick<Sale, "lines" | "discount">) {
  return quoteTotals({ lines: s.lines, discount: s.discount ?? 0 });
}

/** Sales that count as revenue (not refunded or cancelled). */
export function liveSales(sales: Sale[]): Sale[] {
  return sales.filter((s) => (s.status ?? "Completed") === "Completed");
}

function maxNumber(values: string[], floor: number): number {
  return Math.max(floor, ...values.map((v) => Number(v.replace(/\D/g, "")) || 0));
}
/** Next invoice number. Invoice numbers are never reused, even after a refund. */
export function nextInvoiceNumber(sales: Sale[]): string {
  return `INV-${maxNumber(sales.map((s) => s.number), 2300) + 1}`;
}
export function nextCreditNote(sales: Sale[]): string {
  return `CN-${maxNumber(sales.flatMap((s) => (s.creditNote ? [s.creditNote] : [])), 100) + 1}`;
}

export function payLabel(p: SalePay): string {
  return p === "Account" ? "Monthly account" : p;
}

export const DEFAULT_BUSINESS: Business = { id: "business", name: "Your tyre shop", address: "", phone: "", email: "", vatNo: "", bankName: "", sortCode: "", accountNo: "", terms: "Payment due on receipt. Thank you for your business." };

/** Fill in anything an older copy of the data is missing. */
export function normalise(d: Partial<DB>): DB {
  const db: DB = {
    sales: d.sales ?? [], purchases: d.purchases ?? [], supplierPrices: d.supplierPrices ?? [], activity: d.activity ?? [],
    customers: d.customers ?? [], vehicles: d.vehicles ?? [], stock: d.stock ?? [], quotes: d.quotes ?? [], bookings: d.bookings ?? [], tasks: d.tasks ?? [],
    movements: d.movements ?? [], suppliers: d.suppliers ?? [], employees: d.employees ?? [], expenses: d.expenses ?? [], settings: d.settings ?? [],
  };
  return db;
}

/** Suppliers named on purchases but missing from the supplier list. */
export function missingSuppliers(db: DB): Supplier[] {
  const have = new Set(db.suppliers.map((s) => s.name));
  const names = Array.from(new Set(db.purchases.map((p) => p.supplier))).filter((n) => n && !have.has(n));
  return names.map((name) => ({ id: uid("su"), name, contact: "", phone: "", email: "", accountNo: "", notes: "" }));
}

/** Minutes past midnight right now. */
export function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function motState(s: string): { label: string; tone: "red" | "amber" | "teal" } {
  const d = daysUntil(s);
  if (d < 0) return { label: `MOT overdue ${-d}d`, tone: "red" };
  if (d <= 30) return { label: `MOT in ${d}d`, tone: "amber" };
  return { label: `MOT ${fmtDate(s, { day: "numeric", month: "short" })}`, tone: "teal" };
}

export function treadTone(mm: number): "red" | "amber" | "teal" {
  if (mm < 2) return "red"; // legal minimum is 1.6mm
  if (mm < 3) return "amber";
  return "teal";
}

/* Deterministic pseudo-random numbers so the demo charts look the same each time. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** 30 days of made-up daily revenue, oldest first. */
export function demoRevenue(): { day: string; value: number }[] {
  const r = seeded(42);
  const out: { day: string; value: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dow = d.getDay();
    const base = dow === 0 ? 1100 : dow === 6 ? 2200 : 1600;
    out.push({ day: isoDay(d), value: Math.round(base + r() * 600 + (29 - i) * 14) });
  }
  return out;
}

/* ---------- seed ---------- */
export function seed(): DB {
  const customers: Customer[] = [
    { id: "c1", name: "Sarah Mitchell", type: "Private", phone: "07700 900123", email: "sarah.m@example.com", town: "Leicester", notes: "Prefers text messages. Asked about winter tyres last visit.", since: daysFromToday(-640) },
    { id: "c2", name: "Khan Plumbing Ltd", type: "Business", phone: "0116 496 0458", email: "office@khanplumbing.example", town: "Loughborough", notes: "Fleet of 3 vans. Invoice monthly. Contact: Imran.", since: daysFromToday(-1100) },
    { id: "c3", name: "James O'Connor", type: "Private", phone: "07700 900456", email: "j.oconnor@example.com", town: "Hinckley", notes: "Turned down premium tyres on price. Try a mid-range option.", since: daysFromToday(-210) },
    { id: "c4", name: "Priya Patel", type: "Private", phone: "07700 900789", email: "priya.p@example.com", town: "Leicester", notes: "", since: daysFromToday(-820) },
    { id: "c5", name: "Midlands Taxis", type: "Business", phone: "0116 496 0901", email: "fleet@midlandstaxis.example", town: "Coventry", notes: "High mileage. Frequent punctures. Good fit for a tyre plan.", since: daysFromToday(-1500) },
    { id: "c6", name: "Tom Hughes", type: "Private", phone: "07700 900321", email: "tom.h@example.com", town: "Market Harborough", notes: "Track days at weekends. Asks for premium only.", since: daysFromToday(-90) },
    { id: "c7", name: "Greenway Deliveries", type: "Business", phone: "0116 496 0777", email: "ops@greenway.example", town: "Leicester", notes: "Electric vans. Needs EV-rated tyres.", since: daysFromToday(-400) },
    { id: "c8", name: "Aisha Rahman", type: "Private", phone: "07700 900654", email: "aisha.r@example.com", town: "Oadby", notes: "New driver. Booked first service with us.", since: daysFromToday(-14) },
  ];

  const vehicles: Vehicle[] = [
    { id: "v1", customerId: "c1", reg: "AB21 XYZ", make: "Ford", model: "Focus", year: 2021, tyreSize: "205/55 R16", mileage: 28400, motDue: daysFromToday(18), lastVisit: daysFromToday(-95), tread: [3.4, 3.2, 5.1, 5.0] },
    { id: "v2", customerId: "c2", reg: "KP19 VAN", make: "Ford", model: "Transit Custom", year: 2019, tyreSize: "215/65 R16C", mileage: 87200, motDue: daysFromToday(9), lastVisit: daysFromToday(-40), tread: [2.1, 1.8, 3.9, 4.2] },
    { id: "v3", customerId: "c2", reg: "KP20 FLT", make: "Vauxhall", model: "Vivaro", year: 2020, tyreSize: "215/65 R16C", mileage: 64150, motDue: daysFromToday(120), lastVisit: daysFromToday(-40), tread: [4.4, 4.5, 5.2, 5.3] },
    { id: "v4", customerId: "c2", reg: "KP22 PLM", make: "Volkswagen", model: "Transporter", year: 2022, tyreSize: "215/65 R16C", mileage: 31900, motDue: daysFromToday(210), lastVisit: daysFromToday(-150), tread: [6.1, 6.0, 6.8, 6.7] },
    { id: "v5", customerId: "c3", reg: "JO17 CAR", make: "BMW", model: "3 Series", year: 2017, tyreSize: "225/45 R18", mileage: 92300, motDue: daysFromToday(45), lastVisit: daysFromToday(-30), tread: [1.9, 2.0, 2.6, 2.4] },
    { id: "v6", customerId: "c4", reg: "PP68 KIA", make: "Kia", model: "Sportage", year: 2018, tyreSize: "225/60 R17", mileage: 55600, motDue: daysFromToday(-5), lastVisit: daysFromToday(-370), tread: [3.0, 2.8, 4.0, 4.1] },
    { id: "v7", customerId: "c4", reg: "PP23 EVE", make: "Tesla", model: "Model 3", year: 2023, tyreSize: "235/45 R18", mileage: 14200, motDue: daysFromToday(600), lastVisit: daysFromToday(-60), tread: [5.8, 5.9, 4.9, 5.0] },
    { id: "v8", customerId: "c5", reg: "MT70 TAX", make: "Toyota", model: "Corolla Hybrid", year: 2020, tyreSize: "205/55 R16", mileage: 168400, motDue: daysFromToday(25), lastVisit: daysFromToday(-12), tread: [4.8, 4.7, 3.1, 3.0] },
    { id: "v9", customerId: "c5", reg: "MT71 CAB", make: "Skoda", model: "Octavia", year: 2021, tyreSize: "205/55 R16", mileage: 141000, motDue: daysFromToday(70), lastVisit: daysFromToday(-50), tread: [2.4, 2.5, 3.6, 3.5] },
    { id: "v10", customerId: "c6", reg: "TH19 GTI", make: "Volkswagen", model: "Golf GTI", year: 2019, tyreSize: "225/40 R18", mileage: 47800, motDue: daysFromToday(160), lastVisit: daysFromToday(-20), tread: [5.5, 5.4, 4.6, 4.7] },
    { id: "v11", customerId: "c7", reg: "GW72 EVN", make: "Mercedes", model: "eVito", year: 2022, tyreSize: "225/55 R17C", mileage: 38900, motDue: daysFromToday(300), lastVisit: daysFromToday(-75), tread: [3.6, 3.7, 3.9, 3.8] },
    { id: "v12", customerId: "c8", reg: "AR14 NEW", make: "Vauxhall", model: "Corsa", year: 2014, tyreSize: "185/65 R15", mileage: 81200, motDue: daysFromToday(28), lastVisit: daysFromToday(-14), tread: [2.2, 2.3, 4.4, 4.3] },
  ];

  const stock: StockItem[] = [
    { id: "s1", size: "205/55 R16", brand: "Michelin", pattern: "Primacy 4+", tier: "Premium", season: "Summer", qty: 4, reorderAt: 8, cost: 72, price: 98 , lastSold: daysFromToday(-1) },
    { id: "s2", size: "205/55 R16", brand: "Hankook", pattern: "Ventus Prime 4", tier: "Mid-range", season: "Summer", qty: 16, reorderAt: 8, cost: 51, price: 69 , lastSold: daysFromToday(-2) },
    { id: "s3", size: "205/55 R16", brand: "Davanti", pattern: "DX390", tier: "Budget", season: "Summer", qty: 22, reorderAt: 10, cost: 31, price: 49 , lastSold: daysFromToday(0) },
    { id: "s4", size: "225/45 R18", brand: "Continental", pattern: "PremiumContact 7", tier: "Premium", season: "Summer", qty: 6, reorderAt: 4, cost: 96, price: 129 , lastSold: daysFromToday(-3) },
    { id: "s5", size: "225/45 R18", brand: "Falken", pattern: "Azenis FK520", tier: "Mid-range", season: "Summer", qty: 8, reorderAt: 4, cost: 64, price: 89 , lastSold: daysFromToday(-5) },
    { id: "s6", size: "225/45 R18", brand: "Landsail", pattern: "LS588", tier: "Budget", season: "Summer", qty: 3, reorderAt: 6, cost: 39, price: 59 , lastSold: daysFromToday(-90) },
    { id: "s7", size: "215/65 R16C", brand: "Michelin", pattern: "Agilis 3", tier: "Premium", season: "Summer", qty: 8, reorderAt: 8, cost: 88, price: 119 , lastSold: daysFromToday(-4) },
    { id: "s8", size: "215/65 R16C", brand: "Nexen", pattern: "Roadian CT8", tier: "Mid-range", season: "Summer", qty: 12, reorderAt: 8, cost: 58, price: 82 , lastSold: daysFromToday(-8) },
    { id: "s9", size: "225/60 R17", brand: "Bridgestone", pattern: "Turanza 6", tier: "Premium", season: "Summer", qty: 4, reorderAt: 4, cost: 92, price: 124 , lastSold: daysFromToday(-12) },
    { id: "s10", size: "225/60 R17", brand: "Goodyear", pattern: "Vector 4Seasons", tier: "Mid-range", season: "All-season", qty: 10, reorderAt: 4, cost: 74, price: 102 , lastSold: daysFromToday(-26) },
    { id: "s11", size: "235/45 R18", brand: "Pirelli", pattern: "P Zero Elect", tier: "Premium", season: "Summer", qty: 2, reorderAt: 4, cost: 118, price: 159 , lastSold: daysFromToday(-40) },
    { id: "s12", size: "225/40 R18", brand: "Michelin", pattern: "Pilot Sport 5", tier: "Premium", season: "Summer", qty: 6, reorderAt: 4, cost: 104, price: 142 , lastSold: daysFromToday(-2) },
    { id: "s13", size: "185/65 R15", brand: "Kumho", pattern: "Ecowing ES31", tier: "Budget", season: "Summer", qty: 14, reorderAt: 8, cost: 33, price: 52 , lastSold: daysFromToday(-1) },
    { id: "s14", size: "185/65 R15", brand: "Nokian", pattern: "Snowproof 1", tier: "Mid-range", season: "Winter", qty: 8, reorderAt: 6, cost: 52, price: 76 , lastSold: daysFromToday(-75) },
    { id: "s15", size: "205/55 R16", brand: "Vredestein", pattern: "Wintrac", tier: "Mid-range", season: "Winter", qty: 5, reorderAt: 8, cost: 55, price: 79 , lastSold: daysFromToday(-110) },
    { id: "s16", size: "225/55 R17C", brand: "Continental", pattern: "VanContact Eco", tier: "Premium", season: "Summer", qty: 4, reorderAt: 4, cost: 98, price: 132 , lastSold: daysFromToday(-30) },
  ];

  const tyreLine = (s: StockItem, qty: number): QuoteLine => ({ id: uid("l"), label: `${s.brand} ${s.pattern} ${s.size}`, qty, unit: s.price, kind: "tyre", stockId: s.id, cost: s.cost });
  const svc = (key: string, qty: number): QuoteLine => {
    const x = SERVICES.find((s) => s.key === key)!;
    return { id: uid("l"), label: x.label, qty, unit: x.unit, kind: "service" };
  };
  const s = (id: string) => stock.find((x) => x.id === id)!;

  const quotes: Quote[] = [
    { id: "q1", number: "Q-1041", customerId: "c3", vehicleId: "v5", status: "Follow-up", created: daysFromToday(-6), lines: [tyreLine(s("s5"), 4), svc("fit", 4), svc("disposal", 4)], discount: 0, note: "Mid-range alternative after premium quote was turned down." },
    { id: "q2", number: "Q-1042", customerId: "c2", vehicleId: "v2", status: "Sent", created: daysFromToday(-3), lines: [tyreLine(s("s8"), 2), svc("fit", 2), svc("valve", 2), svc("disposal", 2)], discount: 5, note: "Fleet discount applied." },
    { id: "q3", number: "Q-1043", customerId: "c1", vehicleId: "v1", status: "Draft", created: daysFromToday(-1), lines: [tyreLine(s("s15"), 4), svc("fit", 4)], discount: 0, note: "Winter set, ask about storage." },
    { id: "q4", number: "Q-1038", customerId: "c5", vehicleId: "v9", status: "Won", created: daysFromToday(-9), lines: [tyreLine(s("s2"), 2), svc("fit", 2), svc("disposal", 2)], discount: 0, note: "" },
    { id: "q5", number: "Q-1036", customerId: "c6", vehicleId: "v10", status: "Won", created: daysFromToday(-12), lines: [tyreLine(s("s12"), 2), svc("fit", 2), svc("align", 1)], discount: 0, note: "" },
    { id: "q6", number: "Q-1039", customerId: "c4", vehicleId: "v6", status: "Lost", created: daysFromToday(-15), lines: [tyreLine(s("s9"), 4), svc("fit", 4), svc("align", 1)], discount: 0, note: "Went elsewhere on price." },
    { id: "q7", number: "Q-1044", customerId: "c8", vehicleId: "v12", status: "Sent", created: daysFromToday(-2), lines: [tyreLine(s("s13"), 2), svc("fit", 2), svc("valve", 2), svc("disposal", 2)], discount: 0, note: "Front pair low on tread." },
    { id: "q8", number: "Q-1040", customerId: "c7", vehicleId: "v11", status: "Follow-up", created: daysFromToday(-8), lines: [tyreLine(s("s16"), 4), svc("fit", 4), svc("tpms", 1)], discount: 3, note: "" },
  ];

  const today = daysFromToday(0);
  const tomorrow = daysFromToday(1);
  const bookings: Booking[] = [
    { id: "b1", customerId: "c5", vehicleId: "v8", date: today, start: 8 * 60 + 30, duration: 45, bay: 0, service: "Rear pair + balance", status: "Done" },
    { id: "b2", customerId: "c1", vehicleId: "v1", date: today, start: 9 * 60 + 30, duration: 30, bay: 1, service: "Puncture repair", status: "Done" },
    { id: "b3", customerId: "c6", vehicleId: "v10", date: today, start: 10 * 60, duration: 60, bay: 2, service: "4-wheel alignment", status: "In progress" },
    { id: "b4", customerId: "c2", vehicleId: "v2", date: today, start: 11 * 60, duration: 60, bay: 0, service: "Front pair + valves", status: "Booked" },
    { id: "b5", customerId: "c8", vehicleId: "v12", date: today, start: 13 * 60 + 30, duration: 45, bay: 1, service: "Tyre check + front pair", status: "Booked" },
    { id: "b6", customerId: "c7", vehicleId: "v11", date: today, start: 15 * 60, duration: 90, bay: 0, service: "4 × van tyres + TPMS", status: "Booked" },
    { id: "b7", customerId: "c4", vehicleId: "v7", date: tomorrow, start: 9 * 60, duration: 60, bay: 1, service: "Rotation + alignment", status: "Booked" },
    { id: "b8", customerId: "c3", vehicleId: "v5", date: tomorrow, start: 11 * 60 + 30, duration: 60, bay: 0, service: "4 × tyres (if quote accepted)", status: "Booked" },
    { id: "b9", customerId: "c5", vehicleId: "v9", date: daysFromToday(2), start: 10 * 60, duration: 45, bay: 0, service: "Front pair", status: "Booked" },
    { id: "b10", customerId: "c2", vehicleId: "v3", date: daysFromToday(3), start: 14 * 60, duration: 60, bay: 2, service: "Alignment check", status: "Booked" },
  ];

  const tasks: Task[] = [
    { id: "t1", text: "Follow up Q-1041 with James O'Connor", due: "Today", done: false, href: "/quotes" },
    { id: "t2", text: "Call Khan Plumbing: KP19 VAN MOT in 9 days", due: "Today", done: false, href: "/customers" },
    { id: "t3", text: "Reorder Michelin Primacy 4+ 205/55 R16 (4 left)", due: "Today", done: false, href: "/stock" },
    { id: "t4", text: "Send winter tyre offer to customers with 2021+ cars", due: "Tomorrow", done: false },
    { id: "t5", text: "Check supplier price list update", due: "This week", done: false },
  ];

  /* ---- sales (each one is also an invoice) ---- */
  const now = Math.max(9 * 60 + 30, Math.min(nowMinutes(), 17 * 60 + 30));
  const sale = (n: number, day: number, time: number, sid: string, qty: number, pay: PayMethod, staff: string, customerId?: string, reg?: string, unitOverride?: number, extra: string[] = ["fit"]): Sale => {
    const st = s(sid);
    const tl = tyreLine(st, qty);
    if (unitOverride) tl.unit = unitOverride;
    return { id: "sa" + n, number: `INV-${2300 + n}`, date: daysFromToday(day), time, customerId, reg, lines: [tl, ...extra.map((k) => svc(k, k === "align" || k === "tpms" ? 1 : qty))], pay, staff, status: "Completed", log: [{ at: `${daysFromToday(day)}T${fmtTime(time)}`, who: staff, what: "Created and completed the sale" }] };
  };
  const sales: Sale[] = [
    sale(1, 0, 8 * 60 + 55, "s3", 1, "Card", "Jess, front desk", undefined, "LR15 KTD"),
    sale(2, 0, 9 * 60 + 15, "s2", 2, "Bank transfer", "Ali, fitter", "c5", "MT70 TAX", undefined, ["fit", "disposal"]),
    sale(3, 0, Math.min(now, 10 * 60 + 5), "s13", 1, "Cash", "Dan, fitter", "c1", "AB21 XYZ", 41, []),
    sale(4, 0, Math.min(now, 10 * 60 + 40), "s12", 2, "Card", "Ali, fitter", "c6", "TH19 GTI", undefined, ["fit", "align"]),
    sale(5, -1, 11 * 60, "s5", 4, "Card", "Dan, fitter", "c3", "JO17 CAR", undefined, ["fit", "disposal"]),
    sale(6, -1, 14 * 60 + 20, "s8", 2, "Bank transfer", "Ali, fitter", "c2", "KP20 FLT", undefined, ["fit", "valve"]),
    sale(7, -1, 16 * 60, "s3", 2, "Cash", "Jess, front desk", undefined, "YC66 PLK"),
    sale(8, -2, 10 * 60 + 30, "s10", 4, "Card", "Dan, fitter", "c4", "PP68 KIA", undefined, ["fit", "align"]),
    sale(9, -2, 15 * 60, "s1", 2, "Card", "Ali, fitter", undefined, "FD18 HWE", 79),
    sale(10, -3, 9 * 60 + 40, "s16", 4, "Bank transfer", "Dan, fitter", "c7", "GW72 EVN", undefined, ["fit", "tpms"]),
  ];
  /* earlier made-up sales so reports have a month of history */
  const rnd = seeded(7);
  const picks = ["s2", "s3", "s5", "s8", "s10", "s13", "s1", "s4", "s12", "s16"];
  const pays: PayMethod[] = ["Card", "Card", "Cash", "Bank transfer"];
  const fitters = ["Ali, fitter", "Dan, fitter", "Jess, front desk"];
  const history: Sale[] = [];
  for (let day = -45; day <= -4; day++) {
    const n = parseDay(daysFromToday(day)).getDay() === 0 ? 3 : 9;
    for (let k = 0; k < n; k++) {
      const c = rnd() < 0.55 ? customers[Math.floor(rnd() * customers.length)] : undefined;
      const qty = rnd() < 0.5 ? 2 : rnd() < 0.7 ? 4 : 1;
      history.push(sale(0, day, 9 * 60 + k * 80 + Math.floor(rnd() * 40), picks[Math.floor(rnd() * picks.length)], qty, pays[Math.floor(rnd() * pays.length)], fitters[Math.floor(rnd() * fitters.length)], c?.id, undefined, undefined, rnd() < 0.5 ? ["fit", "disposal"] : ["fit"]));
    }
  }
  history.forEach((h, i) => {
    h.id = "sh" + i;
    h.number = `INV-${2301 - history.length + i}`;
  });
  sales.push(...history.reverse());

  /* ---- supplier invoices ---- */
  const purchases: Purchase[] = [
    { id: "p1", supplier: "Midlands Tyre Supply", ref: "MTS-88412", date: daysFromToday(-1), source: "Scanned", lines: [{ stockId: "s2", qty: 8, cost: 51 }, { stockId: "s3", qty: 10, cost: 31 }] },
    { id: "p2", supplier: "Northway Wholesale", ref: "NW/5521", date: daysFromToday(-4), source: "Scanned", lines: [{ stockId: "s1", qty: 4, cost: 72 }, { stockId: "s4", qty: 4, cost: 96 }] },
    { id: "p3", supplier: "TyreHub Direct", ref: "TH-20931", date: daysFromToday(-9), source: "Typed", lines: [{ stockId: "s13", qty: 12, cost: 33 }, { stockId: "s8", qty: 6, cost: 58 }] },
  ];
  const supplierPrices: SupplierPrice[] = [];
  stock.forEach((st, i) => {
    supplierPrices.push({ stockId: st.id, supplier: SUPPLIERS[0], cost: st.id === "s2" ? 48 : st.cost });
    supplierPrices.push({ stockId: st.id, supplier: SUPPLIERS[1], cost: Math.round((st.cost * (i % 3 === 0 ? 0.94 : 1.04)) * 100) / 100 });
    supplierPrices.push({ stockId: st.id, supplier: SUPPLIERS[2], cost: Math.round((st.cost * (i % 4 === 1 ? 0.97 : 1.08)) * 100) / 100 });
  });

  const t = (mins: number) => fmtTime(Math.max(8 * 60, Math.min(now, mins)));
  const activity: Activity[] = [
    { id: "a1", who: "Ali, fitter", text: "Finished 2 × Michelin Pilot Sport 5 on TH19 GTI", at: t(10 * 60 + 40), icon: "check" },
    { id: "a2", who: "Dan, fitter", text: "Sold 1 × Kumho 185/65 R15 below usual price (£41)", at: t(10 * 60 + 5), icon: "alert" },
    { id: "a3", who: "Ali, fitter", text: "Started 4-wheel alignment in the alignment bay", at: t(10 * 60), icon: "wrench" },
    { id: "a4", who: "Jess, front desk", text: "Booked Aisha Rahman in for 13:30", at: t(9 * 60 + 20), icon: "calendar" },
    { id: "a5", who: "Ali, fitter", text: "Invoice INV-2302 raised for Midlands Taxis", at: t(9 * 60 + 15), icon: "quote" },
    { id: "a6", who: "Jess, front desk", text: "Opened the shop", at: "08:00", icon: "clock" },
  ];

  const suppliers: Supplier[] = [
    { id: "su1", name: SUPPLIERS[0], contact: "Trade desk", phone: "0116 496 0100", email: "orders@mts.example", accountNo: "PF-2231", notes: "Next-day delivery if ordered by 4pm." },
    { id: "su2", name: SUPPLIERS[1], contact: "Gemma", phone: "0115 496 0200", email: "sales@northway.example", accountNo: "NW-0912", notes: "Best on premium brands." },
    { id: "su3", name: SUPPLIERS[2], contact: "Online orders", phone: "0121 496 0300", email: "help@tyrehub.example", accountNo: "TH-5540", notes: "Twice-daily delivery." },
  ];
  purchases.forEach((p) => (p.supplierId = suppliers.find((x) => x.name === p.supplier)?.id));

  /* stock movements behind the demo sales and supplier invoices */
  const movements: StockMove[] = [];
  purchases.forEach((p) => p.lines.forEach((l) => movements.push({ id: uid("m"), stockId: l.stockId, date: p.date, time: 8 * 60, qty: l.qty, reason: "Purchase", ref: p.ref, refId: p.id, who: "You (owner)" })));
  sales.forEach((sa) => sa.lines.forEach((l) => l.stockId && movements.push({ id: uid("m"), stockId: l.stockId, date: sa.date, time: sa.time, qty: -l.qty, reason: "Sale", ref: sa.number, refId: sa.id, who: sa.staff })));
  movements.sort((a, b) => (a.date === b.date ? b.time - a.time : a.date < b.date ? 1 : -1));

  const employees: Employee[] = [
    { id: "e1", name: "Ali", role: "Fitter", payType: "Hourly", rate: 13.5, phone: "07700 900111", start: daysFromToday(-900), active: true },
    { id: "e2", name: "Dan", role: "Fitter", payType: "Hourly", rate: 12.6, phone: "07700 900222", start: daysFromToday(-300), active: true },
    { id: "e3", name: "Jess", role: "Front desk", payType: "Salary", rate: 24500, phone: "07700 900333", start: daysFromToday(-500), active: true },
  ];
  const ex = (n: number, day: number, amount: number, category: ExpenseCategory, description: string, method: PayMethod = "Bank transfer", employeeId?: string): Expense => ({ id: "ex" + n, date: daysFromToday(day), amount, category, description, method, employeeId, addedBy: "You (owner)" });
  const expenses: Expense[] = [
    ex(1, -1, 1820, "Payroll", "Weekly wages: Ali", "Bank transfer", "e1"),
    ex(2, -1, 1510, "Payroll", "Weekly wages: Dan", "Bank transfer", "e2"),
    ex(3, -3, 2040, "Payroll", "Monthly salary: Jess", "Bank transfer", "e3"),
    ex(4, -5, 64, "Staff", "Work boots for Dan", "Card", "e2"),
    ex(5, -2, 412, "Utilities", "Electricity"),
    ex(6, -10, 2250, "Premises", "Rent"),
    ex(7, -4, 85, "Transport", "Van fuel", "Card"),
    ex(8, -6, 39, "Operational", "Software subscriptions", "Card"),
    ex(9, -8, 150, "Marketing", "Local Facebook ads", "Card"),
    ex(10, -12, 96, "Utilities", "Water"),
  ];
  const settings: Business[] = [{ ...DEFAULT_BUSINESS, name: "Demo Tyres Ltd", address: "Unit 4, Example Trading Estate, Leicester LE1 0XX", phone: "0116 496 0000", email: "hello@demotyres.example", vatNo: "GB 000 0000 00", bankName: "Example Bank", sortCode: "00-00-00", accountNo: "12345678" }];

  return { sales, purchases, supplierPrices, activity, customers, vehicles, stock, quotes, bookings, tasks, movements, suppliers, employees, expenses, settings };
}

/* ---------- reporting periods ---------- */
export type Period = "This month" | "Last month" | "Last 30 days" | "This year";
export const PERIODS: Period[] = ["This month", "Last month", "Last 30 days", "This year"];
/** First and last day (inclusive, YYYY-MM-DD) of a period. */
export function periodRange(p: Period): [string, string] {
  const t = new Date();
  if (p === "This month") return [isoDay(new Date(t.getFullYear(), t.getMonth(), 1)), isoDay(t)];
  if (p === "Last month") return [isoDay(new Date(t.getFullYear(), t.getMonth() - 1, 1)), isoDay(new Date(t.getFullYear(), t.getMonth(), 0))];
  if (p === "This year") return [isoDay(new Date(t.getFullYear(), 0, 1)), isoDay(t)];
  return [daysFromToday(-29), isoDay(t)];
}
export function inRange(day: string, [from, to]: [string, string]): boolean {
  return day >= from && day <= to;
}
