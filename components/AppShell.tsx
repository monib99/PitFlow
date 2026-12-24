"use client";

/* The frame around every PitFlow screen: sidebar, top bar, command palette, theme. */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon, TyreLogo } from "./brand";
import { ToastProvider, useToast } from "./ui";
import { StoreProvider, useStore } from "@/lib/store";
import { AuthGate, ROLE_LABEL, View, useAuth } from "@/lib/auth";
import { Login, Pending } from "./Login";
import { initials } from "@/lib/data";
import { daysFromToday, daysUntil } from "@/lib/data";
import { announceQuery } from "@/lib/query";

type NavItem = { label: string; icon: string; href: string; count?: number };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // people joining a shop have no account yet, so this page is outside the sign-in
  if (pathname.startsWith("/join")) return <ToastProvider>{children}</ToastProvider>;
  const view: View = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/management") ? "management" : "shop";
  return (
    <ToastProvider>
      <AuthGate view={view} splash={<Splash />} login={<Login />} pending={(p, out, team) => <Pending profile={p} platformTeam={team} onSignOut={out} />}>
        <Body view={view}>{children}</Body>
      </AuthGate>
    </ToastProvider>
  );
}

function Body({ view, children }: { view: View; children: React.ReactNode }) {
  const { platformAdmin, platformTeam } = useAuth();
  // these pages are about PitFlow, not one shop, so they don't load any shop's records
  if ((view === "admin" && platformAdmin) || (view === "management" && platformTeam)) return <PlatformFrame view={view}>{children}</PlatformFrame>;
  return (
    <StoreProvider fallback={<Splash />}>
      <Frame>{children}</Frame>
    </StoreProvider>
  );
}

function PlatformFrame({ view, children }: { view: View; children: React.ReactNode }) {
  const { profile, platformAdmin, signOut } = useAuth();
  useTheme();
  return (
    <div className="main">
      <header className="topbar" style={{ flexWrap: "wrap", height: "auto", paddingTop: 10, paddingBottom: 10 }}>
        <TyreLogo size={34} />
        <b style={{ fontFamily: "var(--display)", fontSize: 17 }}>PitFlow {view}</b>
        <div style={{ flex: 1 }} />
        {view === "admin" && <Link href="/management" className="btn sm">Management</Link>}
        {view === "management" && platformAdmin && <Link href="/admin" className="btn sm">Admin</Link>}
        {profile.shop_id && <Link href="/" className="btn sm">Back to my shop</Link>}
        <button className="btn sm" onClick={() => signOut()}>
          <Icon name="logout" size={15} /> Sign out
        </button>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}

function Splash() {
  return (
    <div className="splash">
      <div className="inner">
        <TyreLogo size={56} spin />
        <div style={{ fontFamily: "var(--display)", fontSize: 22, fontWeight: 800 }}>PitFlow</div>
        <div style={{ color: "var(--side-muted)", fontSize: 13 }}>Your business. In motion.</div>
      </div>
    </div>
  );
}

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    let t: "light" | "dark" = "light";
    try {
      const saved = localStorage.getItem("pitflow-theme");
      if (saved === "dark" || saved === "light") t = saved;
      else if (window.matchMedia("(prefers-color-scheme: dark)").matches) t = "dark";
    } catch {}
    setTheme(t);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("pitflow-theme", theme);
    } catch {}
  }, [theme]);
  return [theme, setTheme] as const;
}

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { db, sync } = useStore();
  const { profile, shopName, isDemo, platformAdmin, platformTeam, can, signOut } = useAuth();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [bell, setBell] = useState(false);
  const [theme, setTheme] = useTheme();

  const today = daysFromToday(0);
  const openQuotes = db.quotes.filter((q) => q.status === "Sent" || q.status === "Follow-up" || q.status === "Draft").length;
  const low = db.stock.filter((s) => s.qty <= s.reorderAt).length;
  const todayBookings = db.bookings.filter((b) => b.date === today && b.status !== "Done").length;

  const nav: NavItem[] = [
    { label: "Dashboard", icon: "dashboard", href: "/" },
    { label: "Customers", icon: "customers", href: "/customers", count: db.customers.length },
    { label: "Vehicles", icon: "car", href: "/vehicles", count: db.vehicles.length },
    { label: "Bookings", icon: "calendar", href: "/bookings", count: todayBookings || undefined },
    { label: "Quotes", icon: "quote", href: "/quotes", count: openQuotes },
    { label: "Sales", icon: "pound", href: "/sales", count: db.sales.filter((x) => x.date === today).length || undefined },
    { label: "Stock", icon: "stock", href: "/stock", count: low || undefined },
    ...(can.purchases ? [{ label: "Suppliers", icon: "truck", href: "/suppliers" }, { label: "Purchases", icon: "scan", href: "/purchases" }] : []),
    ...(can.expenses ? [{ label: "Team & Pay", icon: "wallet", href: "/team" }] : []),
    ...(can.reports ? [{ label: "Reports", icon: "report", href: "/reports" }] : []),
  ];

  const alerts = useMemo(() => {
    const a: { text: string; href: string; tone: string }[] = [];
    db.stock.filter((s) => s.qty <= s.reorderAt).slice(0, 3).forEach((s) => a.push({ text: `${s.brand} ${s.size} is low (${s.qty} left)`, href: "/stock", tone: "amber" }));
    db.vehicles.filter((v) => daysUntil(v.motDue) <= 14).forEach((v) => a.push({ text: `${v.reg}: MOT ${daysUntil(v.motDue) < 0 ? "overdue" : `due in ${daysUntil(v.motDue)} days`}`, href: "/vehicles", tone: "red" }));
    db.quotes.filter((q) => q.status === "Follow-up").forEach((q) => a.push({ text: `${q.number} needs a follow-up`, href: "/quotes", tone: "purple" }));
    return a;
  }, [db]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useEffect(() => {
    setOpen(false);
    setBell(false);
    setMenu(false);
  }, [pathname]);

  return (
    <div className="shell">
      <div className={`scrim ${open ? "open" : ""}`} onClick={() => setOpen(false)} />
      <aside className={`side ${collapsed ? "collapsed" : ""} ${open ? "open" : ""}`}>
        <div className="brand">
          <TyreLogo size={38} />
          <div className="hide-c">
            <b>PitFlow</b>
            <small>Your business. In motion.</small>
          </div>
        </div>
        <div className="section hide-c">Workspace</div>
        {nav.map((n) => {
          const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={`nav ${active ? "active" : ""}`} title={n.label}>
              <Icon name={n.icon} />
              <span className="hide-c">{n.label}</span>
              {n.count !== undefined && <span className="count hide-c">{n.count}</span>}
            </Link>
          );
        })}
        <div style={{ flex: 1 }} />
        <div className="ai-card hide-c">
          <b>
            <Icon name="sparkles" size={15} /> AI Sales Manager
          </b>
          {openQuotes} open quotes. PitFlow drafts the follow-ups, you approve every message.
          <Link href="/quotes" className="btn sm" style={{ marginTop: 10, width: "100%", background: "rgba(255,255,255,.12)", borderColor: "transparent", color: "#fff" }}>
            Review quotes <Icon name="arrowRight" size={14} />
          </Link>
        </div>
        <button className="side-btn collapse-btn" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} />
          <span className="hide-c">Collapse</span>
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn icon ghost menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Icon name="search" />
            <span>Search customers, regs, quotes…</span>
            <kbd className="hide-sm">Ctrl K</kbd>
          </button>
          <div style={{ flex: 1 }} />
          {isDemo && (
            <span className="demo-pill hide-sm">
              <Icon name="alert" size={12} /> Demo data
            </span>
          )}
          {sync !== "saved" && (
            <span className={`badge ${sync === "error" ? "t-red" : "t-grey"} hide-sm`}>{sync === "error" ? "Not saved, check connection" : "Saving…"}</span>
          )}
          <button className="btn icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Switch light or dark theme">
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          <div style={{ position: "relative" }}>
            <button className="btn icon" onClick={() => setBell(!bell)} aria-label="Notifications" aria-expanded={bell}>
              <Icon name="bell" />
              {alerts.length > 0 && (
                <span style={{ position: "absolute", top: 7, right: 8, width: 8, height: 8, borderRadius: 9, background: "var(--red)", boxShadow: "0 0 0 2px var(--surface)" }} />
              )}
            </button>
            {bell && (
              <div className="card" style={{ position: "absolute", right: 0, top: 48, width: 320, padding: 10, zIndex: 40, animation: "pf-pop .25s var(--ease)" }}>
                <div style={{ fontWeight: 700, padding: "4px 8px 8px" }}>Needs attention</div>
                {alerts.map((a, i) => (
                  <Link key={i} href={a.href} className="list-item" style={{ margin: 0, width: "100%", padding: "9px 8px" }}>
                    <span className={`badge t-${a.tone}`} style={{ padding: 4 }}>
                      <span className="dot" />
                    </span>
                    <span className="small" style={{ flex: 1 }}>{a.text}</span>
                    <Icon name="chevronRight" size={14} />
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div style={{ position: "relative" }}>
            <button className="row" onClick={() => setMenu(!menu)} aria-expanded={menu} style={{ gap: 9, marginLeft: 4, border: 0, background: "transparent", cursor: "pointer", padding: 0, textAlign: "left" }}>
              <div className="avatar" style={{ background: "linear-gradient(135deg,#12B8A6,#635BFF)", width: 36, height: 36 }}>{initials(profile.full_name || profile.email || "PitFlow") || "PF"}</div>
              <div className="hide-sm" style={{ lineHeight: 1.2 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{profile.full_name || profile.email}</div>
                <div className="muted" style={{ fontSize: 12 }}>{ROLE_LABEL[profile.role]} · {shopName}</div>
              </div>
            </button>
            {menu && (
              <div className="card" style={{ position: "absolute", right: 0, top: 48, width: 240, padding: 8, zIndex: 40, animation: "pf-pop .25s var(--ease)" }}>
                <div className="small muted" style={{ padding: "6px 8px" }}>{profile.email ?? "Demo account"}</div>
                <div className="small" style={{ padding: "0 8px 8px", fontWeight: 650 }}>{ROLE_LABEL[profile.role]}</div>
                {can.team && (
                  <Link href="/team" className="list-item" style={{ margin: 0, width: "100%", padding: "9px 8px" }}>
                    <Icon name="customers" size={15} /> <span className="small">Team and roles</span>
                  </Link>
                )}
                {platformTeam && (
                  <Link href="/management" className="list-item" style={{ margin: 0, width: "100%", padding: "9px 8px" }}>
                    <Icon name="tasks" size={15} /> <span className="small">Management</span>
                  </Link>
                )}
                {platformAdmin && (
                  <Link href="/admin" className="list-item" style={{ margin: 0, width: "100%", padding: "9px 8px" }}>
                    <Icon name="building" size={15} /> <span className="small">Manage shops</span>
                  </Link>
                )}
                <button className="list-item" style={{ margin: 0, width: "100%", padding: "9px 8px" }} onClick={() => signOut()}>
                  <Icon name="logout" size={15} /> <span className="small">Sign out</span>
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="content" key={pathname}>
          {children}
        </main>
      </div>
      {palette && <Palette onClose={() => setPalette(false)} theme={theme} setTheme={setTheme} />}
    </div>
  );
}

/* ---------- Command palette (Ctrl/Cmd + K) ---------- */
type Cmd = { group: string; label: string; hint?: string; icon: string; run: () => void };

function Palette({ onClose, theme, setTheme }: { onClose: () => void; theme: string; setTheme: (t: "light" | "dark") => void }) {
  const router = useRouter();
  const { db, reset } = useStore();
  const { isDemo, can } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  const go = useCallback(
    (href: string) => {
      router.push(href);
      announceQuery();
      onClose();
    },
    [router, onClose],
  );

  const cmds = useMemo<Cmd[]>(() => {
    const base: Cmd[] = [
      { group: "Go to", label: "Dashboard", icon: "dashboard", run: () => go("/") },
      { group: "Go to", label: "Sales and invoices", icon: "pound", run: () => go("/sales") },
      { group: "Go to", label: "Purchases", icon: "scan", run: () => go("/purchases") },
      { group: "Go to", label: "Customers", icon: "customers", run: () => go("/customers") },
      { group: "Go to", label: "Vehicles", icon: "car", run: () => go("/vehicles") },
      { group: "Go to", label: "Quotes", icon: "quote", run: () => go("/quotes") },
      { group: "Go to", label: "Stock", icon: "stock", run: () => go("/stock") },
      { group: "Go to", label: "Bookings", icon: "calendar", run: () => go("/bookings") },
      { group: "Actions", label: "Record a sale", icon: "plus", run: () => go("/sales?new=1") },
      { group: "Actions", label: "Scan a supplier invoice", icon: "scan", run: () => go("/purchases?scan=1") },
      { group: "Actions", label: "New quote", hint: "Quote calculator", icon: "plus", run: () => go("/quotes?new=1") },
      { group: "Actions", label: "New booking", icon: "calendar", run: () => go("/bookings?new=1") },
      { group: "Actions", label: "Add customer", icon: "user", run: () => go("/customers?new=1") },
      { group: "Actions", label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme", icon: theme === "dark" ? "sun" : "moon", run: () => { setTheme(theme === "dark" ? "light" : "dark"); onClose(); } },
      ...(isDemo && can.delete ? [{ group: "Actions", label: "Reset demo data", icon: "refresh", run: () => { reset(); toast("Demo data reset"); onClose(); } }] : []),
    ];
    const term = q.trim().toLowerCase().replace(/\s/g, "");
    if (!term) return base;
    const hits: Cmd[] = [];
    db.customers.forEach((c) => {
      if ((c.name + c.phone + c.town).toLowerCase().replace(/\s/g, "").includes(term)) hits.push({ group: "Customers", label: c.name, hint: c.town, icon: c.type === "Business" ? "building" : "user", run: () => go(`/customers?id=${c.id}`) });
    });
    db.vehicles.forEach((v) => {
      if ((v.reg + v.make + v.model + v.tyreSize).toLowerCase().replace(/\s/g, "").includes(term)) hits.push({ group: "Vehicles", label: v.reg, hint: `${v.make} ${v.model}`, icon: "car", run: () => go(`/vehicles?id=${v.id}`) });
    });
    db.quotes.forEach((x) => {
      if (x.number.toLowerCase().replace(/[-\s]/g, "").includes(term.replace("-", ""))) hits.push({ group: "Quotes", label: x.number, hint: x.status, icon: "quote", run: () => go(`/quotes?id=${x.id}`) });
    });
    db.stock.forEach((s) => {
      if ((s.size + s.brand + s.pattern).toLowerCase().replace(/\s/g, "").includes(term)) hits.push({ group: "Stock", label: `${s.brand} ${s.pattern}`, hint: `${s.size} · ${s.qty} in stock`, icon: "tyre", run: () => go("/stock") });
    });
    return [...hits, ...base.filter((b) => b.label.toLowerCase().replace(/\s/g, "").includes(term))];
  }, [q, db, go, theme, setTheme, reset, toast, onClose, isDemo, can.delete]);

  useEffect(() => setSel(0), [q]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSel((s) => Math.min(cmds.length - 1, s + 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSel((s) => Math.max(0, s - 1));
      }
      if (e.key === "Enter") cmds[sel]?.run();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [cmds, sel, onClose]);

  let last = "";
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog palette" role="dialog" aria-modal="true" aria-label="Search and commands">
        <div className="row" style={{ padding: "0 16px", gap: 8 }}>
          <Icon name="search" />
          <input autoFocus placeholder="Type a name, reg, tyre size or command…" value={q} onChange={(e) => setQ(e.target.value)} />
          <kbd>Esc</kbd>
        </div>
        <div className="results">
          {cmds.length === 0 && <div className="empty small">Nothing matches “{q}”.</div>}
          {cmds.map((c, i) => {
            const head = c.group !== last ? c.group : null;
            last = c.group;
            return (
              <div key={c.group + c.label + i}>
                {head && <div className="group">{head}</div>}
                <button className={`opt ${i === sel ? "on" : ""}`} onMouseEnter={() => setSel(i)} onClick={c.run}>
                  <span className="ic">
                    <Icon name={c.icon} size={15} />
                  </span>
                  <span style={{ flex: 1, fontWeight: 600 }}>{c.label}</span>
                  {c.hint && <span className="small muted">{c.hint}</span>}
                  {i === sel && <Icon name="arrowRight" size={14} />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
