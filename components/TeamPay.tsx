"use client";

/*
  Team & Pay: business expenses (managers and owner) and staff wages (owner only).
  This RECORDS what was paid. It does not run payroll: PAYE, National Insurance
  and pensions still go through payroll software and HMRC.
*/

import { useMemo, useState } from "react";
import { Icon } from "./brand";
import { Badge, Card, CountUp, Empty, Modal, Segmented, useToast } from "./ui";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import {
  EXPENSE_CATEGORIES, Employee, Expense, ExpenseCategory, PAY_METHODS, PERIODS, PRIVATE_CATEGORIES, PayMethod, Period,
  daysFromToday, fmtDate, inRange, money, periodRange, uid,
} from "@/lib/data";

const CAT_TONE: Record<ExpenseCategory, "purple" | "teal" | "amber" | "grey" | "red"> = {
  Payroll: "purple", Staff: "purple", Utilities: "amber", Premises: "teal", Transport: "grey", Operational: "grey", Marketing: "red", Other: "grey",
};
const BAR: Record<string, string> = { purple: "var(--purple)", teal: "var(--teal)", amber: "var(--amber)", grey: "var(--muted)", red: "var(--red)" };

function useVisibleExpenses() {
  const { db } = useStore();
  const { can } = useAuth();
  return can.wages ? db.expenses : db.expenses.filter((e) => !PRIVATE_CATEGORIES.includes(e.category));
}

export function PayAndExpenses() {
  const { db, addExpense, deleteExpense } = useStore();
  const { can } = useAuth();
  const toast = useToast();
  const all = useVisibleExpenses();
  const [period, setPeriod] = useState<Period>("This month");
  const [cat, setCat] = useState<"All" | ExpenseCategory>("All");
  const [adding, setAdding] = useState(false);
  const range = periodRange(period);
  const inPeriod = all.filter((e) => inRange(e.date, range));
  const list = inPeriod.filter((e) => cat === "All" || e.category === cat).sort((a, b) => (a.date < b.date ? 1 : -1));
  const total = inPeriod.reduce((a, e) => a + e.amount, 0);
  const byCat = EXPENSE_CATEGORIES.map((c) => ({ c, n: inPeriod.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const payroll = inPeriod.filter((e) => e.category === "Payroll").reduce((a, e) => a + e.amount, 0);
  const who = (id?: string) => db.employees.find((x) => x.id === id)?.name;

  return (
    <>
      <div className="row wrap" style={{ justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
        <Segmented value={period} options={PERIODS} onChange={setPeriod} />
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Add expense
        </button>
      </div>
      <div className="grid kpis stagger" style={{ marginBottom: 18 }}>
        <Card className="kpi">
          <span className="label">Total expenses</span>
          <div className="value"><CountUp value={total} format={(n) => money(n)} /></div>
          <div className="small muted">{fmtDate(range[0], { day: "numeric", month: "short" })} to {fmtDate(range[1], { day: "numeric", month: "short" })} · {inPeriod.length} payments</div>
        </Card>
        {can.wages && (
          <Card className="kpi">
            <span className="label">Wages paid</span>
            <div className="value" style={{ color: "var(--purple-ink)" }}><CountUp value={payroll} format={(n) => money(n)} /></div>
            <div className="small muted">Payroll category</div>
          </Card>
        )}
        <Card className="kpi">
          <span className="label">Biggest cost</span>
          <div className="value" style={{ fontSize: 22 }}>{byCat[0]?.c ?? "None"}</div>
          <div className="small muted">{byCat[0] ? money(byCat[0].n) : "Nothing recorded"}</div>
        </Card>
      </div>

      <div className="split">
        <Card className="rise" style={{ padding: 0 }}>
          <div className="row wrap" style={{ padding: 14, gap: 6, borderBottom: "1px solid var(--border)" }}>
            {(["All", ...EXPENSE_CATEGORIES.filter((c) => can.wages || !PRIVATE_CATEGORIES.includes(c))] as const).map((c) => (
              <button key={c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>{c}</button>
            ))}
          </div>
          {list.length === 0 ? (
            <Empty icon="wallet" title="Nothing recorded in this period">Add rent, bills, fuel, wages and any other cost.</Empty>
          ) : (
            <div className="scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>What</th>
                    <th>Category</th>
                    <th className="r">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id}>
                      <td className="small num">{fmtDate(e.date, { day: "numeric", month: "short" })}</td>
                      <td>
                        <b className="small">{e.description}</b>
                        <div className="small muted">{e.method}{who(e.employeeId) ? ` · ${who(e.employeeId)}` : ""} · added by {e.addedBy}</div>
                      </td>
                      <td><Badge tone={CAT_TONE[e.category]}>{e.category}</Badge></td>
                      <td className="r num"><b>{money(e.amount, 2)}</b></td>
                      <td className="r">
                        {can.delete && (
                          <button
                            className="btn sm icon ghost"
                            aria-label={`Delete ${e.description}`}
                            onClick={() => {
                              deleteExpense(e.id);
                              toast(`${e.description} deleted`);
                            }}
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card className="rise sticky">
          <h2 style={{ fontSize: 16, marginBottom: 12 }}>By category</h2>
          {byCat.length === 0 && <div className="small muted">Nothing yet.</div>}
          {byCat.map(({ c, n }) => (
            <div key={c} style={{ padding: "7px 0" }}>
              <div className="row small" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                <span style={{ fontWeight: 600 }}>{c}</span>
                <span className="num muted">{money(n)} · {Math.round((n / Math.max(1, total)) * 100)}%</span>
              </div>
              <div className="meter">
                <i style={{ width: `${(n / Math.max(1, total)) * 100}%`, background: BAR[CAT_TONE[c]] }} />
              </div>
            </div>
          ))}
          {!can.wages && <div className="small muted" style={{ marginTop: 10 }}>Wages and staff costs are hidden. Only the owner sees them.</div>}
        </Card>
      </div>

      {adding && (
        <AddExpense
          onClose={() => setAdding(false)}
          onSave={(e) => {
            addExpense(e);
            setAdding(false);
            toast(`${money(e.amount, 2)} ${e.category.toLowerCase()} expense added`);
          }}
        />
      )}
    </>
  );
}

function AddExpense({ onClose, onSave, preset }: { onClose: () => void; onSave: (e: Expense) => void; preset?: Partial<Expense> }) {
  const { db } = useStore();
  const { can, profile } = useAuth();
  const cats = EXPENSE_CATEGORIES.filter((c) => can.wages || !PRIVATE_CATEGORIES.includes(c));
  const [category, setCategory] = useState<ExpenseCategory>(preset?.category ?? (cats.includes("Utilities") ? "Utilities" : cats[0]));
  const [description, setDescription] = useState(preset?.description ?? "");
  const [amount, setAmount] = useState(preset?.amount ? String(preset.amount) : "");
  const [date, setDate] = useState(preset?.date ?? daysFromToday(0));
  const [method, setMethod] = useState<PayMethod>(preset?.method ?? "Bank transfer");
  const [employeeId, setEmployeeId] = useState(preset?.employeeId ?? "");
  const forStaff = category === "Payroll" || category === "Staff";
  const value = Number(amount) || 0;
  const valid = value > 0 && description.trim().length > 1 && !!date;
  return (
    <Modal title={preset?.employeeId ? "Record pay" : "Add expense"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSave({ id: uid("ex"), date, amount: Math.round(value * 100) / 100, category, description: description.trim(), method, employeeId: forStaff ? employeeId || undefined : undefined, addedBy: profile.full_name || profile.email || "You (owner)" });
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ex-cat">Category</label>
            <select id="ex-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ex-amt">Amount paid (£)</label>
            <input id="ex-amt" className="input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0.00" />
          </div>
          <div className="field full">
            <label htmlFor="ex-desc">What was it for?</label>
            <input id="ex-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Electricity, December" />
          </div>
          <div className="field">
            <label htmlFor="ex-date">Date paid</label>
            <input id="ex-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Paid by</label>
            <Segmented value={method} options={PAY_METHODS} onChange={setMethod} />
          </div>
          {forStaff && (
            <div className="field full">
              <label htmlFor="ex-emp">Team member</label>
              <select id="ex-emp" className="input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Not for one person</option>
                {db.employees.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}, {m.role}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

export function Staff() {
  const { db, saveEmployee, addExpense } = useStore();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>("This month");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [paying, setPaying] = useState<Employee | null>(null);
  const paid = useMemo(() => {
    const m: Record<string, number> = {};
    const r = periodRange(period);
    db.expenses.filter((e) => e.employeeId && inRange(e.date, r)).forEach((e) => (m[e.employeeId!] = (m[e.employeeId!] ?? 0) + e.amount));
    return m;
  }, [db.expenses, period]);
  const team = [...db.employees].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  return (
    <>
      <div className="row wrap" style={{ justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
        <Segmented value={period} options={PERIODS} onChange={setPeriod} />
        <button className="btn primary" onClick={() => setEditing({ id: uid("e"), name: "", role: "Fitter", payType: "Hourly", rate: 0, phone: "", start: daysFromToday(0), active: true })}>
          <Icon name="plus" /> Add team member
        </button>
      </div>
      <div className="small" style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: "var(--amber-soft)", color: "var(--amber-ink)", fontWeight: 600 }}>
        <Icon name="alert" size={13} /> This keeps a record of what you pay. It doesn’t run payroll: PAYE, National Insurance and pensions still go through your payroll software or accountant.
      </div>
      <Card className="rise" style={{ padding: 0 }}>
        {team.length === 0 && <Empty icon="customers" title="No team members yet">Add the people you pay. They don’t need a PitFlow login.</Empty>}
        {team.map((m) => (
          <div key={m.id} className="row wrap" style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)", opacity: m.active ? 1 : 0.55 }}>
            <span className="avatar" style={{ width: 38, height: 38, background: "linear-gradient(135deg,#635BFF,#12B8A6)" }}>{m.name.slice(0, 1).toUpperCase()}</span>
            <div style={{ flex: "1 1 160px" }}>
              <b>{m.name}</b> {!m.active && <Badge tone="grey">Left</Badge>}
              <div className="small muted">{m.role} · {m.payType === "Hourly" ? `${money(m.rate, 2)} an hour` : `${money(m.rate)} a year`}{m.phone ? ` · ${m.phone}` : ""}</div>
            </div>
            <div style={{ textAlign: "right", minWidth: 110 }}>
              <b className="num">{money(paid[m.id] ?? 0, 2)}</b>
              <div className="small muted">paid, {period.toLowerCase()}</div>
            </div>
            <button className="btn sm" onClick={() => setEditing(m)}>Edit</button>
            <button className="btn sm primary" onClick={() => setPaying(m)} disabled={!m.active}>
              <Icon name="pound" size={14} /> Record pay
            </button>
          </div>
        ))}
      </Card>

      {editing && (
        <EditEmployee
          e={editing}
          onClose={() => setEditing(null)}
          onSave={(e) => {
            saveEmployee(e);
            setEditing(null);
            toast(`${e.name} saved`);
          }}
        />
      )}
      {paying && (
        <AddExpense
          preset={{ category: "Payroll", employeeId: paying.id, description: `Wages: ${paying.name}`, method: "Bank transfer" }}
          onClose={() => setPaying(null)}
          onSave={(e) => {
            addExpense(e);
            setPaying(null);
            toast(`${money(e.amount, 2)} pay recorded for ${paying.name}`);
          }}
        />
      )}
    </>
  );
}

function EditEmployee({ e, onClose, onSave }: { e: Employee; onClose: () => void; onSave: (e: Employee) => void }) {
  const [f, setF] = useState<Employee>(e);
  const [rate, setRate] = useState(e.rate ? String(e.rate) : "");
  const valid = f.name.trim().length > 0;
  return (
    <Modal title={e.name ? `Edit ${e.name}` : "Add team member"} onClose={onClose}>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (valid) onSave({ ...f, name: f.name.trim(), rate: Number(rate) || 0 });
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor="em-name">Name</label>
            <input id="em-name" className="input" autoFocus value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="em-role">Job</label>
            <input id="em-role" className="input" value={f.role} onChange={(x) => setF({ ...f, role: x.target.value })} />
          </div>
          <div className="field">
            <label>Paid</label>
            <Segmented value={f.payType} options={["Hourly", "Salary"]} onChange={(v) => setF({ ...f, payType: v })} />
          </div>
          <div className="field">
            <label htmlFor="em-rate">{f.payType === "Hourly" ? "Hourly rate (£)" : "Yearly salary (£)"}</label>
            <input id="em-rate" className="input" inputMode="decimal" value={rate} onChange={(x) => setRate(x.target.value.replace(/[^\d.]/g, ""))} />
          </div>
          <div className="field">
            <label htmlFor="em-phone">Phone</label>
            <input id="em-phone" className="input" value={f.phone} onChange={(x) => setF({ ...f, phone: x.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="em-start">Start date</label>
            <input id="em-start" className="input" type="date" value={f.start} onChange={(x) => setF({ ...f, start: x.target.value })} />
          </div>
          <div className="field full row" style={{ gap: 8 }}>
            <input id="em-active" type="checkbox" checked={f.active} onChange={(x) => setF({ ...f, active: x.target.checked })} />
            <label htmlFor="em-active" style={{ margin: 0 }}>Still works here</label>
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Save</button>
        </div>
      </form>
    </Modal>
  );
}
