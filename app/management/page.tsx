"use client";

/*
  PitFlow: Management (opens at /management). For the people who run PitFlow together:
  the platform admin and partners. Shared tasks, and the list of client shops to look at.
  The database only answers for those people, and never gives them a shop's records here.
*/

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/brand";
import { Badge, Card, Empty, Modal, PageHead, Segmented, Tone, useToast } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { daysFromToday, fmtDate } from "@/lib/data";

const AREAS = ["Marketing", "Strategy", "Sales", "Product", "Other"] as const;
const STATUSES = ["To do", "Doing", "Done"] as const;
type Area = (typeof AREAS)[number];
type Status = (typeof STATUSES)[number];
type Task = { id: string; title: string; notes: string; area: Area; status: Status; assignee: string | null; due: string | null };
type Person = { user_id: string; name: string };
type Shop = { id: string; name: string; created_at: string; people: number; owner_joined: boolean };

const AREA_TONE: Record<Area, Tone> = { Marketing: "purple", Strategy: "teal", Sales: "amber", Product: "grey", Other: "grey" };

export default function ManagementPage() {
  const { platformTeam } = useAuth();
  const [tab, setTab] = useState<"Tasks" | "Clients">("Tasks");
  if (!platformTeam) return <Card><Empty icon="alert" title="This page is only for PitFlow's management team" /></Card>;
  return (
    <>
      <PageHead title="Management" sub="The work of running PitFlow, shared between you and your partners.">
        <Segmented value={tab} options={["Tasks", "Clients"]} onChange={setTab} />
      </PageHead>
      {tab === "Tasks" ? <Tasks /> : <Clients />}
    </>
  );
}

function Tasks() {
  const toast = useToast();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [area, setArea] = useState<"All" | Area>("All");
  const [editing, setEditing] = useState<Task | "new" | null>(null);

  const load = useCallback(async () => {
    const [t, p] = await Promise.all([
      supabase().from("platform_tasks").select("id, title, notes, area, status, assignee, due").order("due", { nullsFirst: false }).order("created_at"),
      supabase().rpc("platform_people"),
    ]);
    const error = t.error ?? p.error;
    if (error) toast(error.message, "alert");
    setTasks((t.data as Task[] | null) ?? []);
    setPeople((p.data as Person[] | null) ?? []);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function move(t: Task, status: Status) {
    const { error } = await supabase().from("platform_tasks").update({ status }).eq("id", t.id);
    if (error) return toast(error.message, "alert");
    setTasks((l) => l?.map((x) => (x.id === t.id ? { ...x, status } : x)) ?? null);
  }

  const shown = useMemo(() => tasks?.filter((t) => area === "All" || t.area === area) ?? [], [tasks, area]);
  const today = daysFromToday(0);

  return (
    <>
      <div className="row wrap" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <select className="input" style={{ width: "auto" }} aria-label="Show tasks for" value={area} onChange={(e) => setArea(e.target.value as "All" | Area)}>
          <option value="All">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <button className="btn primary" onClick={() => setEditing("new")}>
          <Icon name="plus" /> Add task
        </button>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", alignItems: "start" }}>
        {STATUSES.map((s) => {
          const list = shown.filter((t) => t.status === s);
          return (
            <Card key={s} className="rise">
              <div className="card-head">
                <h2>{s}</h2>
                <span className="sub">{tasks ? list.length : ""}</span>
              </div>
              {!tasks && <div className="skeleton" style={{ height: 80 }} />}
              {tasks && list.length === 0 && <div className="small muted">Nothing here.</div>}
              {list.map((t) => (
                <div key={t.id} style={{ padding: "12px 0", borderTop: "1px solid var(--border)", overflowWrap: "anywhere" }}>
                  <button onClick={() => setEditing(t)} style={{ border: 0, padding: 0, background: "transparent", color: "inherit", font: "inherit", fontWeight: 650, textAlign: "left", cursor: "pointer" }}>
                    {t.title}
                  </button>
                  {t.notes && <div className="small muted" style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{t.notes}</div>}
                  <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
                    <Badge tone={AREA_TONE[t.area]}>{t.area}</Badge>
                    <span className="small muted">{people.find((p) => p.user_id === t.assignee)?.name ?? "Nobody yet"}</span>
                    {t.due && (
                      <span className="small" style={{ fontWeight: 600, color: t.due < today && t.status !== "Done" ? "var(--red-ink)" : "var(--muted)" }}>
                        Due {fmtDate(t.due, { day: "numeric", month: "short" })}
                      </span>
                    )}
                    <select className="input" style={{ width: "auto", height: 32, marginLeft: "auto" }} aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => move(t, e.target.value as Status)}>
                      {STATUSES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </div>
                </div>
              ))}
            </Card>
          );
        })}
      </div>
      {editing && <TaskForm task={editing === "new" ? undefined : editing} people={people} onClose={() => setEditing(null)} onSaved={load} />}
    </>
  );
}

function TaskForm({ task, people, onClose, onSaved }: { task?: Task; people: Person[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ title: task?.title ?? "", notes: task?.notes ?? "", area: task?.area ?? ("Marketing" as Area), assignee: task?.assignee ?? "", due: task?.due ?? "" });
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  async function finish(work: PromiseLike<{ error: { message: string } | null }>, done: string) {
    setBusy(true);
    const { error } = await work;
    setBusy(false);
    if (error) return toast(error.message, "alert");
    toast(done);
    onSaved();
    onClose();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !f.title.trim()) return;
    const row = { title: f.title.trim(), notes: f.notes.trim(), area: f.area, assignee: f.assignee || null, due: f.due || null };
    const table = supabase().from("platform_tasks");
    finish(task ? table.update(row).eq("id", task.id) : table.insert(row), task ? "Task saved" : "Task added");
  }

  return (
    <Modal title={task ? "Edit task" : "Add a task"} onClose={onClose}>
      <form onSubmit={save}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="tk-title">Task</label>
            <input id="tk-title" className="input" required maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="field full">
            <label htmlFor="tk-notes">Notes (optional)</label>
            <textarea id="tk-notes" className="input" rows={3} maxLength={4000} style={{ height: "auto", paddingTop: 10 }} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="tk-area">Area</label>
            <select id="tk-area" className="input" value={f.area} onChange={(e) => set({ area: e.target.value as Area })}>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tk-who">Who</label>
            <select id="tk-who" className="input" value={f.assignee} onChange={(e) => set({ assignee: e.target.value })}>
              <option value="">Nobody yet</option>
              {people.map((p) => <option key={p.user_id} value={p.user_id}>{p.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="tk-due">Due (optional)</label>
            <input id="tk-due" className="input" type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} />
          </div>
        </div>
        <div className="row wrap" style={{ marginTop: 16 }}>
          {task && (
            <button type="button" className="btn" disabled={busy} onClick={() => (sure ? finish(supabase().from("platform_tasks").delete().eq("id", task.id), "Task deleted") : setSure(true))}>
              <Icon name="trash" size={15} /> {sure ? "Yes, delete it" : "Delete"}
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || !f.title.trim()}>
            <Icon name="check" size={15} /> {task ? "Save" : "Add task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Clients() {
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    supabase().rpc("platform_shops").then(({ data, error }) => {
      if (error) setFailed(true);
      else setShops(data as Shop[]);
    });
  }, []);
  return (
    <Card className="rise">
      <div className="card-head">
        <h2>Client shops</h2>
        {shops && <span className="sub">{shops.length} {shops.length === 1 ? "shop" : "shops"}, {shops.filter((s) => s.owner_joined).length} with their owner on board</span>}
      </div>
      {failed && <Empty icon="alert" title="Could not load the shops">Refresh the page to try again.</Empty>}
      {!shops && !failed && <div className="skeleton" style={{ height: 120 }} />}
      {shops?.map((s) => (
        <div key={s.id} className="row wrap" style={{ padding: "12px 0", borderTop: "1px solid var(--border)" }}>
          <div style={{ flex: 1, minWidth: 180, overflowWrap: "anywhere" }}>
            <b>{s.name}</b>
            <div className="small muted">Added {fmtDate(s.created_at.slice(0, 10))} · {s.people} {s.people === 1 ? "person" : "people"}</div>
          </div>
          {s.owner_joined ? <Badge tone="teal">Owner joined</Badge> : <Badge tone="amber">Waiting for owner</Badge>}
        </div>
      ))}
    </Card>
  );
}
