// Shared look for the 2027 app: the 2026 PRNDL tokens and component styles,
// unchanged (decision 8). Only the icons are new.
import { useCallback, useEffect, useRef, useState } from "react";
import { GreenFlag, RadioHeadset, YellowFlag } from "../icons";

export const C = {
  bg: "rgb(11,11,11)",
  surface: "rgb(21,21,29)",
  surfaceRaised: "rgb(26,26,36)",
  hairline: "rgb(38,38,43)",
  rowLine: "rgb(30,30,38)",
  rowLine2: "rgb(32,32,40)",
  borderStrong: "rgb(48,48,55)",
  textPrimary: "rgb(254,254,254)",
  textBody: "rgb(247,244,241)",
  textSecondary: "rgb(208,208,213)",
  textMuted: "rgb(170,171,177)",
  textFaint: "rgb(96,96,102)",
  red: "rgb(225,6,0)",
  redHover: "rgb(169,5,0)",
  redLight: "rgb(233,68,64)",
  gold: "rgb(255,209,0)",
  green: "rgb(39,152,62)",
  greenLight: "rgb(93,178,110)",
  orange: "rgb(227,97,0)",
  orangeLight: "rgb(234,136,64)",
  purple: "rgb(170,90,255)",
};

// Player identity accents by seat: Steve red, Trevor orange (as in 2026),
// Christine cyan.
export const SEAT_STYLE = [
  { color: "rgb(225,6,0)", chip: "rgba(225,6,0,.16)", text: "rgb(240,130,128)", row: "rgba(225,6,0,.05)" },
  { color: "rgb(227,97,0)", chip: "rgba(227,97,0,.16)", text: "rgb(241,176,128)", row: "rgba(227,97,0,.05)" },
  { color: "rgb(0,169,206)", chip: "rgba(0,169,206,.16)", text: "rgb(120,210,232)", row: "rgba(0,169,206,.05)" },
];

export const seatStyle = player => SEAT_STYLE[player?.seat ?? 0] ?? SEAT_STYLE[0];

export const FONT = {
  display: "Orbitron,sans-serif",
  label: "'Montserrat',sans-serif",
  body: "'Titillium Web',sans-serif",
};

export const labelStyle = { fontFamily: FONT.label, fontWeight: 700, fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: C.textMuted };
export const smallLabel = { fontFamily: FONT.label, fontWeight: 700, fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", color: C.textMuted };
export const titleStyle = { fontFamily: FONT.display, fontWeight: 700, fontSize: 20, color: C.textPrimary, letterSpacing: "0.03em" };

export function anim(kind, delay = 0) {
  if (kind === "pop") return `popIn .5s cubic-bezier(.2,.9,.25,1) ${delay}ms both`;
  if (kind === "fade") return `fadeIn .3s ease ${delay}ms both`;
  if (kind === "slide") return `slideIn .35s cubic-bezier(.2,.9,.25,1) ${delay}ms both`;
  return `fadeUp .5s cubic-bezier(.2,.8,.2,1) ${delay}ms both`;
}

export const card = { background: C.surface, border: `1px solid ${C.hairline}`, borderRadius: 16, padding: "20px 22px" };
export const tableShell = { border: `1px solid ${C.hairline}`, borderRadius: 14, overflow: "hidden", background: "rgba(21,21,29,.6)" };
export const tableHead = { padding: "12px 20px", background: C.surfaceRaised, ...smallLabel };
export const inputStyle = {
  background: C.surface, border: `1px solid ${C.borderStrong}`, color: C.textBody, padding: "7px 10px",
  borderRadius: 8, fontSize: 13, outline: "none",
};

export function Button({ kind = "primary", children, style, ...rest }) {
  const base = {
    display: "inline-flex", alignItems: "center", gap: 8, borderRadius: 10, fontFamily: FONT.label, fontWeight: 700,
    fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", cursor: rest.disabled ? "default" : "pointer",
    opacity: rest.disabled ? 0.45 : 1, transition: "opacity .2s,background .2s", whiteSpace: "nowrap",
  };
  const kinds = {
    primary: { background: C.red, color: "#fff", padding: "12px 22px", boxShadow: "0 6px 20px rgba(225,6,0,.28)" },
    ghost: { background: "rgb(28,28,36)", border: `1px solid ${C.borderStrong}`, color: C.textMuted, padding: "11px 18px" },
    outline: { background: "rgba(225,6,0,.09)", border: "1px solid rgba(225,6,0,.4)", color: C.redLight, padding: "11px 18px" },
    small: { background: "rgb(28,28,36)", border: `1px solid ${C.borderStrong}`, color: C.textSecondary, padding: "6px 11px", fontSize: 10, borderRadius: 8 },
  };
  return <button type="button" style={{ ...base, ...kinds[kind], ...style }} {...rest}>{children}</button>;
}

export function Spinner({ label = "Loading race data…" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, gap: 16 }}>
      <div style={{ width: 40, height: 40, border: `3px solid ${C.hairline}`, borderTopColor: C.red, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <p style={{ color: C.textFaint, fontSize: 14 }}>{label}</p>
    </div>
  );
}

/** Message banner: yellow flag for errors, green flag for success. */
export function Banner({ kind = "success", children, style }) {
  const err = kind === "error";
  const Icon = err ? YellowFlag : GreenFlag;
  return (
    <div role={err ? "alert" : "status"} style={{
      display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 10, fontSize: 14,
      background: err ? "rgba(255,209,0,.08)" : "rgba(39,152,62,.1)",
      border: `1px solid ${err ? "rgba(255,209,0,.38)" : "rgba(39,152,62,.4)"}`,
      color: err ? "rgb(255,226,120)" : C.greenLight, animation: anim("slide"), ...style,
    }}>
      <Icon size={20} style={{ color: err ? C.gold : C.green }} />
      <span style={{ flex: 1 }}>{children}</span>
    </div>
  );
}

/** Helper text: "Radio check: …" with the team-radio headset. */
export function Tip({ children, style }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 12, color: C.textFaint, lineHeight: 1.5, ...style }}>
      <RadioHeadset size={16} style={{ color: C.textMuted, marginTop: 1 }} />
      <span><b style={{ color: C.textMuted, fontWeight: 600 }}>Radio check:</b> {children}</span>
    </div>
  );
}

export function useToast() {
  const [toast, setToastState] = useState(null);
  const timerRef = useRef(null);
  const setToast = useCallback((text, kind = "success") => {
    clearTimeout(timerRef.current);
    setToastState({ text, kind });
    timerRef.current = setTimeout(() => setToastState(null), kind === "error" ? 9000 : 4500);
  }, []);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  return [toast, setToast];
}

export function Toast({ toast }) {
  if (!toast) return null;
  return <Banner kind={toast.kind}>{toast.text}</Banner>;
}

/** Run an async action with a busy flag and a toast. */
export function useAction(setToast) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, success) => {
    setBusy(true);
    try {
      const out = await fn();
      if (success) setToast(typeof success === "function" ? success(out) : success);
      return out;
    } catch (e) {
      setToast(e.message ?? String(e), "error");
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [setToast]);
  return [busy, run];
}

export function usePersistedState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? v : initialValue;
    } catch {
      return initialValue;
    }
  });
  const setPersisted = useCallback(next => {
    setValue(next);
    try {
      if (next == null || next === "") localStorage.removeItem(key);
      else localStorage.setItem(key, next);
    } catch { /* private mode */ }
  }, [key]);
  return [value, setPersisted];
}

export function useTick(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useCountUp(deps) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let raf;
    const start = performance.now(), dur = 950;
    setProgress(0);
    const step = t => {
      const e = Math.min(1, (t - start) / dur);
      setProgress(1 - Math.pow(1 - e, 3));
      if (e < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return progress;
}

export function PlayerChip({ player, style }) {
  const s = seatStyle(player);
  return (
    <span style={{ fontFamily: FONT.label, fontWeight: 700, fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase", color: s.text, background: s.chip, padding: "4px 9px", borderRadius: 6, whiteSpace: "nowrap", ...style }}>
      {player?.name ?? "—"}
    </span>
  );
}

export function TeamDot({ color, size = 8 }) {
  return <span style={{ width: size, height: size, borderRadius: "50%", background: color ?? C.textFaint, flexShrink: 0, display: "inline-block", boxShadow: "0 0 0 1px rgba(255,255,255,.15)" }} />;
}

export function SectionTitle({ children, right, color = C.red }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ ...labelStyle, color, whiteSpace: "nowrap" }}>{children}</span>
      <span style={{ flex: 1, height: 1, background: C.hairline }} />
      {right}
    </div>
  );
}

export function Modal({ onClose, children, maxWidth = 760, label }) {
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.82)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, animation: anim("fade") }}>
      <div role="dialog" aria-label={label} onClick={e => e.stopPropagation()} style={{ background: C.surface, border: `1px solid ${C.hairline}`, borderRadius: 20, width: "100%", maxWidth, maxHeight: "88vh", overflowY: "auto", padding: 24, animation: anim("pop", 40) }}>
        {children}
      </div>
    </div>
  );
}

export const fmtMoney = n => `${n < 0 ? "−" : n > 0 ? "+" : ""}$${Math.abs(Math.round(n)).toLocaleString()}`;
export const fmtUtc = iso => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
export const fmtLocal = iso => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const fmtDate = iso => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function fmtDuration(ms) {
  if (ms <= 0) return "now";
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}
