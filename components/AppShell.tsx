"use client";

/* The frame around every PitFlow screen: collapsible sidebar + header. */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { C, Icon, TyreLogo } from "./brand";

const NAV = [
  { label: "Dashboard", icon: "dashboard", href: "/", ready: true },
  { label: "Customers", icon: "customers", href: "/customers", ready: true },
  { label: "Vehicles", icon: "car", href: "/vehicles", ready: false },
  { label: "Quotes", icon: "quote", href: "/quotes", ready: false },
  { label: "Stock", icon: "stock", href: "/stock", ready: false },
  { label: "Bookings", icon: "calendar", href: "/bookings", ready: false },
];

export default function AppShell({
  title,
  breadcrumb,
  action,
  children,
}: {
  title: string;
  breadcrumb: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: C.bg, color: C.text }}>
      <aside
        style={{
          width: collapsed ? 76 : 240,
          transition: "width 0.2s ease",
          background: "#fff",
          borderRight: `1px solid ${C.border}`,
          padding: "18px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
          position: "sticky",
          top: 0,
          height: "100vh",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 6px 14px" }}>
          <TyreLogo />
          {!collapsed && (
            <div>
              <div style={{ fontWeight: 800, fontSize: 18 }}>PitFlow</div>
              <div style={{ fontSize: 11, color: C.muted }}>Your business. In motion.</div>
            </div>
          )}
        </div>

        {NAV.map((item) => {
          const active = item.href === pathname;
          const style: React.CSSProperties = {
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 12px",
            borderRadius: 10,
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 600,
            color: active ? "#fff" : item.ready ? C.text : C.muted,
            background: active ? C.purple : "transparent",
            opacity: item.ready ? 1 : 0.6,
            justifyContent: collapsed ? "center" : "flex-start",
          };
          const inner = (
            <>
              <Icon name={item.icon} />
              {!collapsed && <span style={{ flex: 1 }}>{item.label}</span>}
              {!collapsed && !item.ready && <span style={{ fontSize: 10, background: C.bg, padding: "2px 6px", borderRadius: 99 }}>Soon</span>}
            </>
          );
          return item.ready ? (
            <Link key={item.label} href={item.href} className={active ? undefined : "pf-nav"} title={item.label} style={style}>
              {inner}
            </Link>
          ) : (
            <span key={item.label} title={`${item.label}: coming soon`} style={{ ...style, cursor: "default" }}>
              {inner}
            </span>
          );
        })}

        <div style={{ flex: 1 }} />
        <button
          onClick={() => setCollapsed(!collapsed)}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: 10, borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff", color: C.muted, cursor: "pointer", fontWeight: 600 }}
        >
          <Icon name="menu" />
          {!collapsed && "Collapse"}
        </button>
      </aside>

      <main style={{ flex: 1, minWidth: 0, padding: "22px 26px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 13, color: C.muted }}>{breadcrumb}</div>
            <h1 style={{ margin: "2px 0 0", fontSize: 26, fontWeight: 800 }}>{title}</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {action}
            <button aria-label="Notifications" style={{ width: 40, height: 40, borderRadius: 12, border: `1px solid ${C.border}`, background: "#fff", color: C.muted, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <Icon name="bell" />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 40, height: 40, borderRadius: 99, background: C.purpleSoft, color: C.purple, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>BO</div>
              <div style={{ fontSize: 13, lineHeight: 1.2 }}>
                <div style={{ fontWeight: 700 }}>Business Owner</div>
                <div style={{ color: C.muted }}>Owner</div>
              </div>
            </div>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
