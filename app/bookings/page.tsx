"use client";

/*
  PitFlow: Bookings (opens at /bookings)
  Workshop diary by bay. DEMO DATA ONLY.
*/

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, Modal, PageHead, Plate, Segmented, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useQuery } from "@/lib/query";
import { BAYS, Booking, BookingStatus, daysFromToday, fmtDate, fmtTime, parseDay, uid } from "@/lib/data";

const OPEN = 8 * 60;
const CLOSE = 18 * 60;
const PX = 1.15; // pixels per minute
const STATUS_TONE: Record<BookingStatus, "grey" | "amber" | "purple" | "teal"> = { Booked: "grey", Arrived: "amber", "In progress": "purple", Done: "teal" };
const STYLE: Record<BookingStatus, React.CSSProperties> = {
  Booked: { background: "var(--purple-soft)", borderColor: "var(--purple)", color: "var(--ink)" },
  Arrived: { background: "var(--amber-soft)", borderColor: "var(--amber)", color: "var(--ink)" },
  "In progress": { background: "linear-gradient(135deg,#7A6CFF,#635BFF)", borderColor: "#fff", color: "#fff" },
  Done: { background: "var(--teal-soft)", borderColor: "var(--teal)", color: "var(--ink)" },
};

type Draft = { bay: number; start: number; customerId?: string; vehicleId?: string };

export default function BookingsPage() {
  const { db, addBooking, updateBooking } = useStore();
  const toast = useToast();
  const query = useQuery();
  const [day, setDay] = useState(daysFromToday(0));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (query.get("new")) {
      const vehicleId = query.get("vehicle") ?? undefined;
      const customerId = query.get("customer") ?? db.vehicles.find((v) => v.id === vehicleId)?.customerId;
      setDraft({ bay: 0, start: 10 * 60, customerId, vehicleId });
    }
  }, [query, db.vehicles]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => daysFromToday(i)), []);
  const list = db.bookings.filter((b) => b.date === day);
  const isToday = day === daysFromToday(0);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const hours = Array.from({ length: (CLOSE - OPEN) / 60 + 1 }, (_, i) => OPEN + i * 60);
  const booked = list.reduce((s, b) => s + b.duration, 0);
  const capacity = (CLOSE - OPEN) * BAYS.length;
  const cust = (id: string) => db.customers.find((c) => c.id === id);
  const veh = (id: string) => db.vehicles.find((v) => v.id === id);
  const open = db.bookings.find((b) => b.id === openId);

  return (
    <>
      <PageHead title="Bookings" sub="Your workshop diary by bay. Click an empty slot to book a job in.">
        <button className="btn primary" onClick={() => setDraft({ bay: 0, start: 10 * 60 })}>
          <Icon name="plus" /> New booking
        </button>
      </PageHead>

      <div className="days rise" style={{ marginBottom: 16 }}>
        {days.map((d, i) => {
          const n = db.bookings.filter((b) => b.date === d).length;
          return (
            <button key={d} className={`day ${d === day ? "on" : ""}`} onClick={() => setDay(d)}>
              <span className="small" style={{ opacity: 0.7 }}>{i === 0 ? "Today" : fmtDate(d, { weekday: "short" })}</span>
              <b>{parseDay(d).getDate()}</b>
              <span className="small" style={{ opacity: 0.7 }}>{n} job{n === 1 ? "" : "s"}</span>
            </button>
          );
        })}
      </div>

      <div className="split-3">
        <div className="scroll rise">
          <div className="cal" style={{ minWidth: 560 }}>
            <div className="hcell" style={{ borderLeft: 0 }} />
            {BAYS.map((b, i) => (
              <div key={b} className="hcell">
                {b}
                <span className="small muted" style={{ fontWeight: 500, marginLeft: 6 }}>
                  {list.filter((x) => x.bay === i).length}
                </span>
              </div>
            ))}
            <div className="times" style={{ height: (CLOSE - OPEN) * PX }}>
              {hours.map((h) => (
                <span key={h} style={{ top: (h - OPEN) * PX }}>
                  {fmtTime(h)}
                </span>
              ))}
            </div>
            {BAYS.map((_, bay) => (
              <div
                key={bay}
                className="lane"
                style={{ height: (CLOSE - OPEN) * PX, backgroundSize: `100% ${60 * PX}px` }}
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const y = e.nativeEvent.offsetY;
                  const start = Math.min(CLOSE - 30, OPEN + Math.floor(y / PX / 15) * 15);
                  setDraft({ bay, start });
                }}
              >
                {list
                  .filter((b) => b.bay === bay)
                  .map((b) => {
                    const v = veh(b.vehicleId);
                    return (
                      <div
                        key={b.id}
                        className="slot"
                        style={{ top: (b.start - OPEN) * PX + 2, height: b.duration * PX - 4, ...STYLE[b.status] }}
                        onClick={() => setOpenId(b.id)}
                      >
                        <b>{b.service}</b>
                        <span style={{ opacity: 0.8 }}>
                          {fmtTime(b.start)} · {v?.reg}
                        </span>
                      </div>
                    );
                  })}
              </div>
            ))}
            {isToday && nowMin > OPEN && nowMin < CLOSE && <div className="now-line" style={{ top: 45 + (nowMin - OPEN) * PX }} />}
          </div>
        </div>

        <div className="sticky grid" style={{ gap: 16 }}>
          <Card className="rise">
            <div className="small muted">{fmtDate(day, { weekday: "long", day: "numeric", month: "long" })}</div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 6 }}>
              <div>
                <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 28 }}>{Math.round((booked / capacity) * 100)}%</div>
                <div className="small muted">of bay time booked</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 28 }}>{list.length}</div>
                <div className="small muted">jobs</div>
              </div>
            </div>
            <div className="meter" style={{ marginTop: 12 }}>
              <i key={day} style={{ width: `${(booked / capacity) * 100}%`, background: "linear-gradient(90deg,var(--purple),var(--teal))" }} />
            </div>
          </Card>
          <Card className="rise">
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>Jobs</h2>
            {list.length === 0 && <div className="small muted">Nothing booked. Click a slot in the diary to add a job.</div>}
            {[...list].sort((a, b) => a.start - b.start).map((b) => (
              <button key={b.id} className="list-item" onClick={() => setOpenId(b.id)}>
                <b className="num" style={{ width: 44 }}>{fmtTime(b.start)}</b>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 650 }}>{b.service}</span>
                  <span className="small muted">{cust(b.customerId)?.name} · {BAYS[b.bay]}</span>
                </span>
                <Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge>
              </button>
            ))}
          </Card>
        </div>
      </div>

      {draft && (
        <NewBooking
          day={day}
          draft={draft}
          onClose={() => setDraft(null)}
          onSave={(b) => {
            addBooking(b);
            setDay(b.date);
            setDraft(null);
            toast(`Booked ${veh(b.vehicleId)?.reg ?? ""} at ${fmtTime(b.start)}`, "calendar");
          }}
        />
      )}
      {open && (
        <Modal title={open.service} onClose={() => setOpenId(null)}>
          <div className="row" style={{ gap: 12, marginBottom: 14 }}>
            {veh(open.vehicleId) && <Plate reg={veh(open.vehicleId)!.reg} />}
            <div>
              <div style={{ fontWeight: 700 }}>{cust(open.customerId)?.name}</div>
              <div className="small muted">
                {fmtDate(open.date, { weekday: "short", day: "numeric", month: "short" })} · {fmtTime(open.start)} to {fmtTime(open.start + open.duration)} · {BAYS[open.bay]}
              </div>
            </div>
          </div>
          <div className="small muted" style={{ marginBottom: 8 }}>Job status</div>
          <Segmented
            value={open.status}
            options={["Booked", "Arrived", "In progress", "Done"] as BookingStatus[]}
            onChange={(s) => {
              updateBooking(open.id, { status: s });
              toast(`${veh(open.vehicleId)?.reg}: ${s}`);
            }}
          />
          <div className="small muted" style={{ marginTop: 14 }}>
            Phone {cust(open.customerId)?.phone}
          </div>
        </Modal>
      )}
    </>
  );
}

function NewBooking({ day, draft, onClose, onSave }: { day: string; draft: Draft; onClose: () => void; onSave: (b: Booking) => void }) {
  const { db } = useStore();
  const startCustomer = draft.customerId ?? db.customers[0]?.id ?? "";
  const [f, setF] = useState({
    customerId: startCustomer,
    vehicleId: draft.vehicleId ?? db.vehicles.find((v) => v.customerId === startCustomer)?.id ?? "",
    date: day,
    start: draft.start,
    duration: 60,
    bay: draft.bay,
    service: "Fit 2 tyres",
  });
  const vehicles = db.vehicles.filter((v) => v.customerId === f.customerId);
  const times = Array.from({ length: (CLOSE - OPEN) / 15 }, (_, i) => OPEN + i * 15);
  const clash = db.bookings.some((b) => b.date === f.date && b.bay === f.bay && f.start < b.start + b.duration && b.start < f.start + f.duration);
  const valid = f.vehicleId && f.service.trim() && !clash;

  return (
    <Modal title="New booking" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSave({ id: uid("b"), ...f, status: "Booked" });
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor="bc">Customer</label>
            <select id="bc" className="input" value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value, vehicleId: db.vehicles.find((v) => v.customerId === e.target.value)?.id ?? "" })}>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bv">Vehicle</label>
            <select id="bv" className="input" value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })}>
              {vehicles.length === 0 && <option value="">No vehicles on file</option>}
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.reg} · {v.make} {v.model}</option>
              ))}
            </select>
          </div>
          <div className="field full">
            <label htmlFor="bs">Job</label>
            <input id="bs" className="input" list="pf-jobs" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} />
            <datalist id="pf-jobs">
              <option value="Fit 2 tyres" />
              <option value="Fit 4 tyres" />
              <option value="Puncture repair" />
              <option value="4-wheel alignment" />
              <option value="Tyre check" />
              <option value="Seasonal tyre swap" />
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="bd">Date</label>
            <input id="bd" className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="bt">Start</label>
            <select id="bt" className="input" value={f.start} onChange={(e) => setF({ ...f, start: Number(e.target.value) })}>
              {times.map((t) => (
                <option key={t} value={t}>{fmtTime(t)}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bl">Length</label>
            <select id="bl" className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: Number(e.target.value) })}>
              {[30, 45, 60, 90, 120].map((d) => (
                <option key={d} value={d}>{d} minutes</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bb">Bay</label>
            <select id="bb" className="input" value={f.bay} onChange={(e) => setF({ ...f, bay: Number(e.target.value) })}>
              {BAYS.map((b, i) => (
                <option key={b} value={i}>{b}</option>
              ))}
            </select>
          </div>
        </div>
        {clash && (
          <div className="small" style={{ marginTop: 12, padding: 10, borderRadius: 10, background: "var(--red-soft)", color: "var(--red-ink)", fontWeight: 600 }}>
            That bay is already booked at this time. Pick another time or bay.
          </div>
        )}
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Book in</button>
        </div>
      </form>
    </Modal>
  );
}
