import React, { useState, useEffect, useCallback } from "react";
import { Settings, Lock, Plus, X, ArrowLeft, Search } from "lucide-react";
import { api } from "./api";
import { showSaved, useTapLock, Spinner, TapButton } from "./lib/tapLock";
import { haptic } from "./lib/haptics";
import { useSheetSwipe } from "./lib/sheetSwipe";
import { useModalGuard } from "./utils/useModalGuard";

/* ----------------------------- brand tokens ----------------------------- */

export const RED        = "#e93223";

   // brand-red
export const RED_TEXT = "#c4261a";

const RED_ALT    = "#fc0101";

   // brand-red-alt (gradient end)
export const TEAL       = "#5db2b6";

   // brand-teal
export const TEAL_TEXT = "#1b6c70";

const TEAL_ALT   = "#42b4b8";

   // brand-teal-alt (gradient end)
export const WHITE      = "#ffffff";

const BRAND_DARK = "#17181a";

export const INK        = "#1a1a2e";

   // primary text
// Page and raised pieces share one mint ground (same as clinigram.app)
export const PAGE_BG    = "#e2eeee";

   // page / screen background
// Matches clinigram.app (--color-mist)
export const SURFACE    = "#e2eeee";

   // cards, tiles, topbar, nav pill, inputs
export const SUBTLE     = "#ebf4f4";

   // hover fills, dividers, chips
export const MUTE       = "#545b66";

   // gray-500
export const FAINT      = "#56606f";

   // gray-400
export const LINE       = "#cfdfdf";

   // gray-200

// aliases kept for backward compat with existing code
const BG   = SURFACE;

// Neumorphic shadows — matched to telemed design tokens
// Two-shadow technique: dark down-right + white highlight up-left
export const SHADOW_CARD  = "8px 8px 17px #a9c2c2, -8px -8px 17px #ffffff, inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";

export const SHADOW_SOFT  = "5px 5px 11px #a9c2c2, -5px -5px 11px #ffffff, inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";

export const SHADOW_INSET = "inset 5px 5px 10px #a9c2c2, inset -5px -5px 10px #ffffff";

export const SHADOW_CTA   = "7px 8px 16px #a5bfbf, -6px -6px 14px #ffffff, inset 2px 2px 2px rgba(255,255,255,0.4), inset -2px -2px 4px rgba(80,8,0,0.45)";

const SHADOW_TEAL  = "7px 8px 16px #a5bfbf, -6px -6px 14px #ffffff, inset 2px 2px 2px rgba(255,255,255,0.35), inset -2px -2px 4px rgba(0,25,26,0.45)";

// Small controls (chips, switches, close buttons): the raised look, scaled down.
export const SHADOW_CHIP  = "3px 3px 7px #a9c2c2, -3px -3px 7px #ffffff, inset 1px 1px 1px #ffffff, inset -1px -1px 2px rgba(110,145,145,0.4)";

export const SHADOW_TRACK = "inset 3px 3px 7px #a9c2c2, inset -3px -3px 7px #ffffff";

// Raised on the red sign-in screens, where a white highlight would glare.
export const SHADOW_ON_RED = "5px 6px 13px rgba(120,10,0,0.45), -4px -4px 11px rgba(255,140,120,0.45), inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";

export const REVENUE_CATEGORIES = ["Consultation", "Folder Opening", "Procedure", "Investigation", "Admission", "Pharmacy Sale", "Other"];

export const EXPENSE_CATEGORIES = ["Salaries", "Utilities", "Supplies Purchase", "Equipment", "Maintenance", "Other"];

export const SERVICE_CATEGORIES = ["Consultation", "Folder Opening", "Procedure", "Investigation"];

export const UNITS = ["tablets", "vials", "bottles", "packs", "boxes", "units", "ampoules", "sachets"];

export const ROLE_OPTIONS = ["Admin", "Pharmacist", "Front Desk", "Accounts", "Lab Scientist", "Nurse", "Doctor", "Paramedic", "HR", "Other"];

export const isAdminTier = (role) => role === "Admin" || role === "Super Admin";

// The Matron is a nurse who has also been given the duty roster to look after.
export const canEditRoster = (u) => isAdminTier(u.role) || (u.role === "Nurse" && !!u.is_matron);

// Who may generate investigation results: clinical roles by default, plus nurses switched on per-account.
export const canGenerateResults = (u) => isAdminTier(u.role) || u.role === "Doctor" || u.role === "Lab Scientist" || (u.role === "Nurse" && !!u.can_generate_results);

// Weekday column headings for the roster, Monday first (n matches Date.getDay(), 0=Sun).
export const WEEKDAYS = [
  { n: 1, label: "Mon" }, { n: 2, label: "Tue" }, { n: 3, label: "Wed" },
  { n: 4, label: "Thu" }, { n: 5, label: "Fri" }, { n: 6, label: "Sat" }, { n: 0, label: "Sun" },
];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const fmtNaira = (n) => {
  const v = Math.round(Number(n || 0));
  return (v < 0 ? "\u2212\u20a6" : "\u20a6") + Math.abs(v).toLocaleString("en-NG");
};

export const fmtDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export const fmtDateTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " \u00b7 " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};

// Today's date at the clinic. Lagos is UTC+1 all year; toISOString() on its own gives the UTC day,
// which is yesterday until 1 a.m.
export const todayISO = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);

export const daysUntil = (iso) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - new Date(todayISO()).getTime();
  return Math.round(ms / 86400000);
};

export const EXPIRY_WARNING_DAYS = 60;

/* ----------------------------- generic API-backed collection hook ----------------------------- */

// Module-level SWR cache: endpoint → { data, ts }
const _cache = new Map();

// In-flight deduplication: endpoint → Promise
const _inflight = new Map();

// Goes up at every sign-out, so a late reply meant for the previous person is thrown away.
let _signIn = 0;

export function forgetSignedInData() { _signIn += 1; _cache.clear(); _inflight.clear(); presenceMemory.clear(); }

export function useApiCollection(endpoint, { enabled = true } = {}) {
  const cached = _cache.get(endpoint);
  const [data, setData] = useState(cached?.data ?? []);
  const [loaded, setLoaded] = useState(!!cached);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const signIn = _signIn;
    // Deduplicate concurrent calls for same endpoint
    if (!_inflight.has(endpoint)) {
      const req = api.get(endpoint).then((rows) => {
        if (signIn === _signIn) {
          _cache.set(endpoint, { data: rows, ts: Date.now() });
          _inflight.delete(endpoint);
        }
        return rows;
      }).catch((e) => {
        if (signIn === _signIn) _inflight.delete(endpoint);
        throw e;
      });
      _inflight.set(endpoint, req);
    }
    try {
      const rows = await _inflight.get(endpoint);
      if (signIn !== _signIn) return;
      setData(rows);
      setError(null);
    } catch (e) {
      if (signIn === _signIn) setError(e.message);
    } finally {
      if (signIn === _signIn) setLoaded(true);
    }
  }, [endpoint, enabled]);

  useEffect(() => {
    if (!enabled) { setData([]); setLoaded(false); setError(null); return; }
    refresh();
  }, [refresh, enabled]);

  const create = async (body) => {
    const r = await api.post(endpoint, body);
    // The server only returns the new record's id (e.g. { id }), not the full row, so adding
    // that stub to the list crashes screens that read name/hospital_number etc. Reload the
    // real list instead (drop any in-flight load that started before this save).
    _inflight.delete(endpoint);
    refresh(); // not awaited: the form can close now, the list catches up a moment later
    showSaved();
    return r;
  };

  // The list address may end in "?location_id=...", which doesn't belong on one record's address.
  const itemUrl = (id) => `${endpoint.split("?")[0]}/${id}`;

  const update = async (id, body) => {
    const r = await api.put(itemUrl(id), body);
    showSaved();
    setData((prev) => prev.map((item) => (item.id === id ? { ...item, ...r } : item)));
    refresh();
    return r;
  };

  const remove = async (id) => {
    const r = await api.del(itemUrl(id));
    // Optimistic: remove from local state immediately
    setData((prev) => prev.filter((item) => item.id !== id));
    refresh();
    return r;
  };

  return { data, loaded, error, refresh, create, update, remove, setData };
}

export function useSummary(period, offset, ready) {
  const [summary, setSummary] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    if (!ready) { setSummary(null); setLoaded(false); return; }
    const signIn = _signIn;
    try {
      const s = await api.get(`/api/reports/summary?period=${period}&offset=${offset}`);
      if (signIn === _signIn) setSummary(s);
    } catch (e) { /* ignore, will retry on next refresh */ }
    finally { setLoaded(true); }
  }, [period, offset, ready]);
  useEffect(() => { refresh(); }, [refresh]);
  return { summary, loaded, refresh };
}

/* ----------------------------- logo ----------------------------- */

export function ClinigramMark({ size = 30 }) {
  return (
    <img src="/logo.jpg" alt="Clinigram" width={size} height={size} style={{ borderRadius: "50%", flexShrink: 0, objectFit: "cover" }} />
  );
}

function ClinigramWordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
      <ClinigramMark size={28} />
      <div>
        <div style={{ fontSize: 15.5, fontWeight: 800, color: WHITE, lineHeight: 1.1 }}>Clinigram</div>
        <div style={{ fontSize: 9.5, letterSpacing: 1.2, color: "rgba(255,255,255,0.85)", fontWeight: 700, textTransform: "uppercase" }}>Facility Manager</div>
      </div>
    </div>
  );
}

// Light-mode wordmark for surface-color headers
function ClinigramWordmarkLight() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
      <ClinigramMark size={28} />
      <div>
        <div style={{ fontSize: 15.5, fontWeight: 800, color: RED_TEXT, lineHeight: 1.1 }}>Clinigram</div>
        <div style={{ fontSize: 9.5, letterSpacing: 1.2, color: MUTE, fontWeight: 700, textTransform: "uppercase" }}>Facility Manager</div>
      </div>
    </div>
  );
}

/* ───────────────────── staying signed in at the clinic ─────────────────── */

// When the app was last on screen, kept so a reopened app knows it has been away.
const LAST_OPEN_KEY = "clinigram_last_open";

const OUTSIDE_KEY = "clinigram_outside_since";

export const presenceMemory = {
  getLastOpen: () => { try { return Number(localStorage.getItem(LAST_OPEN_KEY)) || null; } catch { return null; } },
  setLastOpen: (t) => { try { localStorage.setItem(LAST_OPEN_KEY, String(t)); } catch { /* optional */ } },
  getOutsideSince: () => { try { return Number(localStorage.getItem(OUTSIDE_KEY)) || null; } catch { return null; } },
  setOutsideSince: (t) => { try { if (t) localStorage.setItem(OUTSIDE_KEY, String(t)); else localStorage.removeItem(OUTSIDE_KEY); } catch { /* optional */ } },
  clear: () => { try { localStorage.removeItem(LAST_OPEN_KEY); localStorage.removeItem(OUTSIDE_KEY); } catch { /* optional */ } },
};

/* ----------------------------- shared UI bits ----------------------------- */

export function Shell({ children }) {
  return (
    <div id="app-root" style={{ background: PAGE_BG, minHeight: "100dvh", fontFamily: "'Poppins', system-ui, sans-serif", color: INK }}>
      {children}
    </div>
  );
}

export function TopBar({ title, subtitle, onSettings, children }) {
  return (
    <div className="fm-topbar" style={{ background: SURFACE, color: INK, padding: "10px 16px 10px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <ClinigramMark size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {title && <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em", color: INK, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>}
          {subtitle && <div style={{ fontSize: 11, color: MUTE, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{subtitle}</div>}
        </div>
        {onSettings && (
          <button onClick={onSettings} style={{ background: SURFACE, border: "none", borderRadius: 12, padding: 8, cursor: "pointer", boxShadow: SHADOW_SOFT, flexShrink: 0 }}>
            <Settings size={17} color={MUTE} />
          </button>
        )}
      </div>
      {children && <div style={{ marginTop: 8 }}>{children}</div>}
    </div>
  );
}

export function Card({ children, style, flat, ...rest }) {
  // flat = a row in a long list: hairline edge, no depth, so lists stay easy to scan
  const look = flat
    ? { background: "#edf6f6", borderRadius: 14, padding: "14px 16px", border: "1px solid #c9dddd" }
    : { background: SURFACE, borderRadius: "24px 24px 24px 10px", padding: 20, boxShadow: SHADOW_CARD };
  return (
    <div {...rest} style={{ ...look, ...style }}>
      {children}
    </div>
  );
}

function SkeletonCard({ rows = 2, style }) {
  const shimmer = {
    background: "linear-gradient(90deg, #d3e4e4 25%, #ebf4f4 50%, #d3e4e4 75%)",
    backgroundSize: "200% 100%",
    animation: "shimmer 1.5s infinite",
    borderRadius: 8,
  };
  return (
    <Card style={style}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ ...shimmer, height: 14, marginBottom: i < rows - 1 ? 10 : 0, width: i === rows - 1 ? "60%" : "100%" }} />
      ))}
    </Card>
  );
}

export function SkeletonList({ count = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} rows={2} />
      ))}
    </div>
  );
}

export function Stat({ icon, label, value, color, sub }) {
  return (
    <Card style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <div style={{ width: 36, height: 36, borderRadius: 12, background: `${color}1A`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: SHADOW_SOFT, flexShrink: 0 }}>
          {icon}
        </div>
        <div style={{ fontSize: 12, color: MUTE, fontWeight: 600 }}>{label}</div>
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color: INK }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 2 }}>{sub}</div>}
    </Card>
  );
}

export function LockedStat({ label, icon, color }) {
  return (
    <Card style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <div style={{ width: 36, height: 36, borderRadius: 12, background: `${color}1A`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: SHADOW_SOFT, flexShrink: 0 }}>
          {icon}
        </div>
        <div style={{ fontSize: 12, color: MUTE, fontWeight: 600 }}>{label}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, color: FAINT }}>
        <Lock size={14} /><span style={{ fontSize: 13.5, fontWeight: 700 }}>Admin only</span>
      </div>
    </Card>
  );
}

export function FAB({ onClick, label = "Add" }) {
  return (
    <button
      onClick={() => { haptic('medium'); onClick?.(); }}
      className="fm-fab"
      style={{
        position: "fixed", bottom: 92, right: 18, zIndex: 30,
        background: `linear-gradient(145deg, #288286 0%, #1c5f63 100%)`,
        color: WHITE, border: "none", borderRadius: 28,
        padding: "13px 20px", display: "flex", alignItems: "center", gap: 6,
        fontWeight: 700, fontSize: 14, boxShadow: SHADOW_TEAL,
        cursor: "pointer", letterSpacing: "-0.01em",
      }}
    >
      <Plus size={18} /> {label}
    </button>
  );
}

// Long lists show a page at a time. Pass the search/filter text as `key` so a new search starts at the top.
export function useMore(list, key, step = 40) {
  const [state, setState] = useState({ key, n: step });
  const n = state.key === key ? state.n : step;
  const button = list.length > n
    ? <GhostButton color={MUTE} onClick={() => setState({ key, n: n + step })}>Show more ({list.length - n} left)</GhostButton>
    : null;
  return [list.slice(0, n), button];
}

export function Sheet({ title, onClose, children, onBack }) {
  const { requestClose, panelProps } = useModalGuard(onClose);
  const swipe = useSheetSwipe(requestClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div
      data-fm-modal
      className="app-no-print"
      style={{ position: "fixed", inset: 0, background: "rgba(26,26,46,0.45)", zIndex: 50, display: "flex", alignItems: "flex-end" }}
      onClick={requestClose}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div
        {...panelProps}
        aria-label={typeof title === "string" ? title : undefined}
        className="fm-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: SURFACE, width: "100%",
          maxHeight: "90dvh",
          overflowY: "auto", overflowX: "hidden",
          borderRadius: "24px 24px 0 0", padding: "0 20px calc(32px + env(safe-area-inset-bottom, 0px))",
          animation: "slideUp 0.22s ease-out", boxShadow: "0 -8px 32px rgba(26,26,46,0.12)",
          overscrollBehaviorY: "contain",
        }}
      >
        {/* Pinned to the top of the panel, so Close stays reachable however far the content scrolls. */}
        <div {...swipe} style={{ ...swipe.style, position: "sticky", top: 0, zIndex: 3, background: SURFACE, margin: "0 -20px 4px", padding: "16px 20px 12px" }}>
        <div style={{ width: 36, height: 4, background: SUBTLE, borderRadius: 4, margin: "0 auto 16px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            {onBack && (
              <button className="neu-press" onClick={onBack} aria-label="Back" style={{ background: SURFACE, boxShadow: SHADOW_CHIP, border: "none", borderRadius: 10, padding: 7, cursor: "pointer", flexShrink: 0 }}>
                <ArrowLeft size={16} color={MUTE} />
              </button>
            )}
            <div style={{ fontSize: 17, fontWeight: 700, color: INK, letterSpacing: "-0.015em", minWidth: 0 }}>{title}</div>
          </div>
          <button className="neu-press" onClick={requestClose} aria-label="Close" style={{ background: SURFACE, boxShadow: SHADOW_CHIP, border: "none", borderRadius: 10, padding: 9, cursor: "pointer", flexShrink: 0, display: "flex" }}>
            <X size={18} color={MUTE} />
          </button>
        </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, style }) {
  return (
    <div style={{ marginBottom: 12, ...style }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: MUTE, marginBottom: 5 }}>{label}</div>
      {children}
    </div>
  );
}

// Carved fields with a hairline edge, so they stay findable in bright light.
// Keeps the teal focus ring from the global input:focus CSS.
export const inputStyle = {
  width: "100%", padding: "11px 12px", borderRadius: 14, border: "1px solid rgba(29,116,120,0.3)",
  fontSize: 15, outline: "none", boxSizing: "border-box", fontFamily: "inherit",
  background: SURFACE, color: INK,
  boxShadow: "inset 3px 3px 7px #a9c2c2, inset -3px -3px 7px #ffffff",
  transition: "border-color 0.15s, box-shadow 0.15s",
};

export function Input(props) { return <input {...props} style={{ ...inputStyle, ...(props.style || {}) }} />; }

export function Select({ options, ...props }) {
  return (
    <select {...props} style={{ ...inputStyle, ...(props.style || {}) }}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export function TextArea(props) { return <textarea {...props} style={{ ...inputStyle, minHeight: 70, resize: "vertical", ...(props.style || {}) }} />; }

function Toggle({ on, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={on}
      style={{ width: 44, height: 26, borderRadius: 999, border: "none", cursor: "pointer",
        background: on ? TEAL : "#D3DBE0", position: "relative", transition: "background 0.15s", flex: "0 0 auto" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: "50%",
        background: WHITE, transition: "left 0.15s", boxShadow: "0 1px 3px rgba(0,0,0,0.25)" }} />
    </button>
  );
}

export function ToggleRow({ label, sub, on, onChange }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 0" }}>
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: INK }}>{label}</div>
        {sub && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 1 }}>{sub}</div>}
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

export function PrimaryButton({ children, onClick, disabled, color, teal }) {
  const [pending, run] = useTapLock(onClick);
  const bg = disabled
    ? "#d1d5db"
    : teal
    ? `linear-gradient(180deg, #26838a 0%, #1f6f75 100%)`
    : `linear-gradient(145deg, #e2321f 0%, #b81d10 100%)`;
  const shadow = disabled ? "none" : teal ? SHADOW_TEAL : SHADOW_CTA;
  // `color` prop kept for backward compat but gradient takes precedence when not disabled
  return (
    <button
      onClick={disabled ? undefined : (e) => { haptic('medium'); run(e); }}
      disabled={disabled || pending}
      aria-busy={pending}
      style={{
        width: "100%", background: bg, color: WHITE, border: "none",
        borderRadius: 999, padding: "13px 0", fontSize: 15, fontWeight: 700,
        cursor: pending ? "wait" : disabled ? "not-allowed" : "pointer",
        opacity: pending ? 0.7 : 1,
        marginTop: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        boxShadow: shadow, letterSpacing: "-0.01em",
        transition: "transform 0.1s, box-shadow 0.1s",
      }}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, color = MUTE }) {
  return (
    <TapButton onClick={onClick} style={{ width: "100%", background: "none", border: "none", color, fontWeight: 700, fontSize: 13.5, padding: "12px 0 2px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
      {children}
    </TapButton>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return <div style={{ background: `${RED}14`, color: RED_TEXT, fontSize: 12.5, fontWeight: 600, padding: "10px 14px", borderRadius: 12, marginBottom: 10 }}>{message}</div>;
}

export function EmptyState({ icon, text, sub, col }) {
  // A list that hasn't arrived yet must never say it is empty.
  if (col && !col.loaded) return <div role="status" aria-label="Loading"><SkeletonList /></div>;
  if (col && col.error && col.data.length === 0) {
    return (
      <div role="alert" style={{ textAlign: "center", padding: "36px 20px", color: MUTE }}>
        <div style={{ fontSize: 14.5, fontWeight: 600 }}>Couldn&apos;t load this list</div>
        <div style={{ fontSize: 13, margin: "4px 0 12px" }}>{col.error}</div>
        <button type="button" onClick={col.refresh} style={{ background: "#edf6f6", color: INK, border: "1px solid #b5cfcf", borderRadius: 12, padding: "9px 18px", fontWeight: 600, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>Try again</button>
      </div>
    );
  }
  return (
    <div style={{ textAlign: "center", padding: "44px 20px", color: FAINT }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 10, opacity: 0.6 }}>{icon}</div>
      <div style={{ fontSize: 14.5, fontWeight: 600 }}>{text}</div>
      {sub && <div style={{ fontSize: 13, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder }) {
  return (
    <div data-nodirty style={{ position: "relative", marginBottom: 12 }}>
      <Search size={16} color="#2b7a7e" style={{ position: "absolute", left: 12, top: 13 }} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ ...inputStyle, paddingLeft: 36, border: "1.5px solid #2b7a7e" }} />
    </div>
  );
}

export function Row({ label, value, color, bold }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: `1px solid #ebf4f4`, fontSize: 13.5 }}>
      <span style={{ color: MUTE }}>{label}</span>
      <span style={{ fontWeight: bold ? 800 : 700, color: color || INK }}>{value}</span>
    </div>
  );
}

export function LockedRow({ label }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: `1px solid #ebf4f4`, fontSize: 13.5 }}>
      <span style={{ color: MUTE }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 4, color: FAINT, fontWeight: 700 }}><Lock size={12} /> Admin only</span>
    </div>
  );
}

export function RoleBadge({ role }) {
  const admin = isAdminTier(role);
  return (
    <span style={{
      fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999,
      background: admin ? "rgba(233,50,35,0.10)" : "rgba(93,178,182,0.14)",
      color: admin ? RED_TEXT : TEAL_TEXT,
      letterSpacing: "0.01em",
    }}>{role}</span>
  );
}

export function Avatar({ name, role, size = 38 }) {
  const admin = isAdminTier(role);
  return (
    <div style={{ width: size, height: size, borderRadius: size / 2, flexShrink: 0, background: admin ? `${RED}18` : `${TEAL}22`, color: admin ? RED_TEXT : TEAL_TEXT, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: size * 0.42 }}>
      {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
  );
}

/* ----------------------------- Manage Users (Admin) ----------------------------- */

export const CLINICAL_ROLES = ["Doctor", "Nurse", "Pharmacist", "Lab Scientist", "Paramedic"];

export const canWriteMedicalDocs = (user) => user.role === "Doctor" || user.role === "Super Admin";

/* ----------------------------- Duty roster (dates, week view, month view) ----------------------------- */

// Each shift belongs to one date (the day it starts). Nothing repeats. Dates are plain
// "YYYY-MM-DD" text worked out in UTC, so a phone's own time zone can't move them by a day.
const dateMs = (iso) => Date.parse(`${iso}T00:00:00Z`);

const msDate = (ms) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso, n) => msDate(dateMs(iso) + n * 86400000);

export const weekdayOf = (iso) => new Date(dateMs(iso)).getUTCDay();

export const mondayOf = (iso) => addDays(iso, -((weekdayOf(iso) + 6) % 7));

export const monthStart = (iso) => `${iso.slice(0, 7)}-01`;

export const onDate = (r, iso) => r.duty_date === iso;

export const addMonths = (iso, n) => msDate(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + n, 1));

export const showDate = (iso, opts) => new Date(dateMs(iso)).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

// The same day of the month in another month, or its last day if that month is shorter.
export function sameDayInMonth(iso, n) {
  const first = addMonths(iso, n);
  const last = addDays(addMonths(first, 1), -1);
  const wanted = `${first.slice(0, 7)}-${iso.slice(8)}`;
  return wanted > last ? last : wanted;
}

export function MatronBadge() {
  return <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: TEAL_TEXT, color: WHITE, flexShrink: 0 }}>Matron</span>;
}

// Format a Postgres TIME ("08:00:00") as "8:00am".
export function fmtDutyTime(t) {
  if (!t) return "";
  const [h, m] = String(t).split(":");
  let hh = Number(h); const ap = hh >= 12 ? "pm" : "am"; hh = hh % 12 || 12;
  return `${hh}:${m}${ap}`;
}

// Format a login/logout timestamp as a short 12-hour clock time (matches fmtDutyTime).
export function fmtClock(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s/g, "").toLowerCase();
}

export const byStart = (a, b) => String(a.start_time || "").localeCompare(String(b.start_time || ""));

// Minutes a login is after the rostered start (positive = late); null if unknown.
export function minsLate(loginIso, startTime) {
  if (!loginIso || !startTime) return null;
  const d = new Date(loginIso);
  const [sh, sm] = String(startTime).split(":").map(Number);
  return (d.getHours() * 60 + d.getMinutes()) - (sh * 60 + sm);
}

// Duty hours text; falls back to the old shift name for rows created before the time change.
export function dutyLabel(r) {
  if (!r.start_time) return r.shift || "";
  const overnight = r.end_time && String(r.end_time) < String(r.start_time);
  return `${fmtDutyTime(r.start_time)} – ${fmtDutyTime(r.end_time)}${overnight ? " (next day)" : ""}`;
}

/* ----------------------------- Patients ----------------------------- */

// A phone number lets a clinic patient later be linked to their Clinigram telemedicine account.
export const cleanPhone = (v) => String(v || "").replace(/[ \t\-()]/g, "");

export const phoneProblem = (v) => (/^\+?[0-9]{10,15}$/.test(cleanPhone(v)) ? "" : "Enter a valid phone number (e.g. 08012345678)");
