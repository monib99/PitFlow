"use client";

/* Reusable PitFlow UI pieces: cards, counters, charts, dialogs, toasts. */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./brand";

export type Tone = "purple" | "teal" | "amber" | "red" | "grey";

/* ---------- Card with a soft spotlight that follows the cursor ---------- */
export function Card({
  children,
  className = "",
  lift = false,
  style,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  lift?: boolean;
  style?: React.CSSProperties;
  onClick?: () => void;
}) {
  return (
    <div
      className={`card spot ${lift ? "lift" : ""} ${className}`}
      style={style}
      onClick={onClick}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      {children}
    </div>
  );
}

export function Badge({ tone = "grey", children, dot = false }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={`badge t-${tone}`}>
      {dot && <span className="dot" />}
      {children}
    </span>
  );
}

/* ---------- Animated number ---------- */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString("en-GB"), duration = 900 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const tick = (t: number) => {
      const p = reduce ? 1 : Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className="num">{format(shown)}</span>;
}

/* ---------- Sparkline ---------- */
export function Sparkline({ data, color = "var(--purple)", height = 36 }: { data: number[]; color?: string; height?: number }) {
  const id = useRef("sp" + Math.random().toString(36).slice(2, 8)).current;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * 100, 100 - ((v - min) / (max - min || 1)) * 88 - 6]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: "100%", height, display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,100 L0,100 Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" pathLength={1} className="draw" />
    </svg>
  );
}

/* ---------- Area chart with hover tooltip ---------- */
export function AreaChart({ data, format, labels }: { data: number[]; format: (n: number) => string; labels: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [w, setW] = useState(600);
  const H = 230;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = Math.max(1, ...data) * 1.12;
  const x = (i: number) => (i / (data.length - 1)) * w;
  const y = (v: number) => H - (v / max) * (H - 10);
  // smooth curve
  const d = data
    .map((v, i) => {
      if (i === 0) return `M${x(0)},${y(v)}`;
      const px = x(i - 1);
      const cx = (px + x(i)) / 2;
      return `C${cx},${y(data[i - 1])} ${cx},${y(v)} ${x(i)},${y(v)}`;
    })
    .join(" ");
  const grid = [0.25, 0.5, 0.75, 1].map((f) => H - f * (H - 10));
  return (
    <div>
      <div
        className="chart"
        ref={ref}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
        onMouseLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${w} ${H}`} key={data.length}>
          <defs>
            <linearGradient id="pf-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#635BFF" stopOpacity="0.3" />
              <stop offset="1" stopColor="#635BFF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pf-line" x1="0" x2="1">
              <stop offset="0" stopColor="#7A6CFF" />
              <stop offset="1" stopColor="#12B8A6" />
            </linearGradient>
          </defs>
          {grid.map((g) => (
            <line key={g} x1="0" x2={w} y1={g} y2={g} stroke="var(--border)" strokeDasharray="3 5" />
          ))}
          <path d={`${d} L${w},${H} L0,${H} Z`} fill="url(#pf-area)" style={{ animation: "pf-fade 1s both" }} />
          <path d={d} fill="none" stroke="url(#pf-line)" strokeWidth="2.5" strokeLinecap="round" pathLength={1} className="draw" />
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--border-strong)" />
              <circle cx={x(hover)} cy={y(data[hover])} r="6" fill="var(--surface)" stroke="#635BFF" strokeWidth="3" />
            </g>
          )}
        </svg>
        {hover !== null && (
          <div className="tip" style={{ left: x(hover), top: y(data[hover]) }}>
            {labels[hover]} · {format(data[hover])}
          </div>
        )}
      </div>
      <div className="axis">
        <span>{labels[0]}</span>
        <span className="hide-sm">{labels[Math.floor(labels.length / 2)]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}

/* ---------- Ring (donut) ---------- */
export function Ring({ value, size = 64, color = "var(--teal)", label }: { value: number; size?: number; color?: string; label?: string }) {
  const r = 26;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg viewBox="0 0 64 64" width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--hover)" strokeWidth="7" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(0.01, value)} 100`}
          style={{ transition: "stroke-dasharray 1s var(--ease)" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontWeight: 800, fontSize: size * 0.22 }}>{label ?? `${Math.round(value)}%`}</div>
    </div>
  );
}

/* ---------- Segmented control with sliding thumb ---------- */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ left: 3, width: 0 });
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLButtonElement>(`button[data-v="${CSS.escape(value)}"]`);
    if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options]);
  return (
    <div className="seg" ref={ref} role="tablist">
      <span className="thumb" style={thumb} />
      {options.map((o) => (
        <button key={o} type="button" data-v={o} role="tab" aria-selected={o === value} className={o === value ? "on" : ""} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/* ---------- UK number plate ---------- */
export function Plate({ reg, size, front = false }: { reg: string; size?: "lg"; front?: boolean }) {
  return (
    <span className={`plate ${size ?? ""} ${front ? "front" : ""}`}>
      <span className="gb">UK</span>
      <span className="reg">{reg}</span>
    </span>
  );
}

const AVATAR_GRADS = [
  "linear-gradient(135deg,#7A6CFF,#4B44D6)",
  "linear-gradient(135deg,#1FCAB7,#0B8F81)",
  "linear-gradient(135deg,#FFC56F,#F08C00)",
  "linear-gradient(135deg,#FF7A9A,#D6336C)",
  "linear-gradient(135deg,#5AB2FF,#1F6FD6)",
];
export function Avatar({ name, text, size = 38 }: { name: string; text: string; size?: number }) {
  const h = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <div className="avatar" style={{ width: size, height: size, background: AVATAR_GRADS[h % AVATAR_GRADS.length], fontSize: size * 0.34 }}>
      {text}
    </div>
  );
}

export function Empty({ icon = "search", title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="ic">
        <Icon name={icon} size={22} />
      </div>
      <div style={{ fontWeight: 700, color: "var(--ink)" }}>{title}</div>
      {children && <div className="small" style={{ marginTop: 4 }}>{children}</div>}
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <span className="stepper">
      <button type="button" aria-label="Decrease" onClick={() => onChange(Math.max(min, value - 1))}>
        <Icon name="minus" size={14} />
      </button>
      <span className="num">{value}</span>
      <button type="button" aria-label="Increase" onClick={() => onChange(Math.min(max, value + 1))}>
        <Icon name="plus" size={14} />
      </button>
    </span>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}

/* ---------- Dialog and drawer ---------- */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEscape(onClose);
  // drawn at the top of the page: cards clip and stack anything inside them
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 720 } : undefined}>
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="btn ghost sm icon" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ onClose, children, label }: { onClose: () => void; children: React.ReactNode; label: string }) {
  useEscape(onClose);
  return (
    <div className="overlay drawer-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </aside>
    </div>
  );
}

/* ---------- Toasts ---------- */
type ToastT = { id: number; text: string; icon: string };
const ToastCtx = createContext<(text: string, icon?: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastT[]>([]);
  const push = useCallback((text: string, icon = "check") => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, text, icon }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div className="toast" key={t.id}>
            <span className="ti">
              <Icon name={t.icon} size={15} />
            </span>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head rise">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}
