import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  LayoutDashboard, Package, Wallet, Users, FileBarChart, Plus, X,
  Search, AlertTriangle, TrendingUp, TrendingDown, Trash2,
  ChevronRight, ChevronLeft, Pill, Stethoscope, Armchair, Folder, BedDouble, FlaskConical, Receipt,
  CalendarDays, Save, Settings, Lock, ShieldCheck, Download,
  ScrollText, Eraser, KeyRound, ArrowLeft, UserPlus, LogOut,
  UserCog, Power, RotateCcw, History,
  FileText, Activity, CalendarClock, PackagePlus, Printer,
  Banknote, Link2, AlertOctagon, Tag, WifiOff, ArrowDownToLine,
  Type, Contrast, LayoutList, Fingerprint, MapPin, Smartphone, Timer, Moon
} from "lucide-react";
import { api, getDeviceCode, setDeviceCode, getToken, setToken, postForBlob, noteSignedOut, checkSignIn, biometricSignIn, bindSession, watchOtherTabs } from "./api";
import { watchPresence } from "./lib/presence";
import { getA11y, setA11y, applyA11y } from "./utils/a11y.js";
import { haptic } from "./lib/haptics";
import { useTapLock, TapButton, Spinner, showSaved } from "./lib/tapLock";
import { useEdgeSwipeGuard } from "./hooks/useEdgeSwipeGuard";
import { useThemeColor } from "./hooks/useThemeColor";
import { usePullToRefresh } from "./hooks/usePullToRefresh";
import AppSplash from "./components/AppSplash";
import InstallBanner from "./components/InstallBanner";
import PullToRefresh from "./components/PullToRefresh";
import BrandLoader from "./components/BrandLoader";
import { useSheetSwipe } from "./lib/sheetSwipe";
import { useModalGuard } from "./utils/useModalGuard";
import { can } from "./utils/roles";
import { MoneyHead, MoneyBreakdown } from "./components/Money.jsx";
import { ClinicalSection, AllergyNotice, PatientClinicalHistory, WaitingRoom, useWaitingRoom, canViewClinical, WaitingConsult } from "./components/Clinical.jsx";
import VisitItemActions from "./components/VisitItemActions.jsx";

/* ----------------------------- brand tokens ----------------------------- */

const RED        = "#e93223";   // brand-red
const RED_TEXT = "#c4261a";
const RED_ALT    = "#fc0101";   // brand-red-alt (gradient end)
const TEAL       = "#5db2b6";   // brand-teal
const TEAL_TEXT = "#1b6c70";
const TEAL_ALT   = "#42b4b8";   // brand-teal-alt (gradient end)
const WHITE      = "#ffffff";
const BRAND_DARK = "#17181a";
const INK        = "#1a1a2e";   // primary text
// Page and raised pieces share one mint ground (same as clinigram.app)
const PAGE_BG    = "#e2eeee";   // page / screen background
// Matches clinigram.app (--color-mist)
const SURFACE    = "#e2eeee";   // cards, tiles, topbar, nav pill, inputs
const SUBTLE     = "#ebf4f4";   // hover fills, dividers, chips
const MUTE       = "#545b66";   // gray-500
const FAINT      = "#56606f";   // gray-400
const LINE       = "#cfdfdf";   // gray-200

// aliases kept for backward compat with existing code
const BG   = SURFACE;

// Neumorphic shadows — matched to telemed design tokens
// Two-shadow technique: dark down-right + white highlight up-left
const SHADOW_CARD  = "8px 8px 17px #a9c2c2, -8px -8px 17px #ffffff, inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";
const SHADOW_SOFT  = "5px 5px 11px #a9c2c2, -5px -5px 11px #ffffff, inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";
const SHADOW_INSET = "inset 5px 5px 10px #a9c2c2, inset -5px -5px 10px #ffffff";
const SHADOW_CTA   = "7px 8px 16px #a5bfbf, -6px -6px 14px #ffffff, inset 2px 2px 2px rgba(255,255,255,0.4), inset -2px -2px 4px rgba(80,8,0,0.45)";
const SHADOW_TEAL  = "7px 8px 16px #a5bfbf, -6px -6px 14px #ffffff, inset 2px 2px 2px rgba(255,255,255,0.35), inset -2px -2px 4px rgba(0,25,26,0.45)";
// Small controls (chips, switches, close buttons): the raised look, scaled down.
const SHADOW_CHIP  = "3px 3px 7px #a9c2c2, -3px -3px 7px #ffffff, inset 1px 1px 1px #ffffff, inset -1px -1px 2px rgba(110,145,145,0.4)";
const SHADOW_TRACK = "inset 3px 3px 7px #a9c2c2, inset -3px -3px 7px #ffffff";
// Raised on the red sign-in screens, where a white highlight would glare.
const SHADOW_ON_RED = "5px 6px 13px rgba(120,10,0,0.45), -4px -4px 11px rgba(255,140,120,0.45), inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";

const REVENUE_CATEGORIES = ["Consultation", "Folder Opening", "Procedure", "Investigation", "Admission", "Pharmacy Sale", "Other"];
const EXPENSE_CATEGORIES = ["Salaries", "Utilities", "Supplies Purchase", "Equipment", "Maintenance", "Other"];
const SERVICE_CATEGORIES = ["Consultation", "Folder Opening", "Procedure", "Investigation"];
const UNITS = ["tablets", "vials", "bottles", "packs", "boxes", "units", "ampoules", "sachets"];
const ROLE_OPTIONS = ["Admin", "Pharmacist", "Front Desk", "Accounts", "Lab Scientist", "Nurse", "Doctor", "Paramedic", "HR", "Other"];
const isAdminTier = (role) => role === "Admin" || role === "Super Admin";
// The Matron is a nurse who has also been given the duty roster to look after.
const canEditRoster = (u) => isAdminTier(u.role) || (u.role === "Nurse" && !!u.is_matron);
// Who may generate investigation results: clinical roles by default, plus nurses switched on per-account.
const canGenerateResults = (u) => isAdminTier(u.role) || u.role === "Doctor" || u.role === "Lab Scientist" || (u.role === "Nurse" && !!u.can_generate_results);
// Weekday column headings for the roster, Monday first (n matches Date.getDay(), 0=Sun).
const WEEKDAYS = [
  { n: 1, label: "Mon" }, { n: 2, label: "Tue" }, { n: 3, label: "Wed" },
  { n: 4, label: "Thu" }, { n: 5, label: "Fri" }, { n: 6, label: "Sat" }, { n: 0, label: "Sun" },
];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const fmtNaira = (n) => {
  const v = Math.round(Number(n || 0));
  return (v < 0 ? "\u2212\u20a6" : "\u20a6") + Math.abs(v).toLocaleString("en-NG");
};

const fmtDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
const fmtDateTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " \u00b7 " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};

// Today's date at the clinic. Lagos is UTC+1 all year; toISOString() on its own gives the UTC day,
// which is yesterday until 1 a.m.
const todayISO = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);

const daysUntil = (iso) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - new Date(todayISO()).getTime();
  return Math.round(ms / 86400000);
};

const EXPIRY_WARNING_DAYS = 60;

/* ----------------------------- generic API-backed collection hook ----------------------------- */

// Module-level SWR cache: endpoint → { data, ts }
const _cache = new Map();
// In-flight deduplication: endpoint → Promise
const _inflight = new Map();
// Goes up at every sign-out, so a late reply meant for the previous person is thrown away.
let _signIn = 0;
function forgetSignedInData() { _signIn += 1; _cache.clear(); _inflight.clear(); presenceMemory.clear(); }

function useApiCollection(endpoint, { enabled = true } = {}) {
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

function useSummary(period, offset, ready) {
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

function ClinigramMark({ size = 30 }) {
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

/* ─────────────────────── responsive helpers ──────────────────────────── */

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 768);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return isDesktop;
}

/* ───────────────────── staying signed in at the clinic ─────────────────── */

// When the app was last on screen, kept so a reopened app knows it has been away.
const LAST_OPEN_KEY = "clinigram_last_open";
const OUTSIDE_KEY = "clinigram_outside_since";
const presenceMemory = {
  getLastOpen: () => { try { return Number(localStorage.getItem(LAST_OPEN_KEY)) || null; } catch { return null; } },
  setLastOpen: (t) => { try { localStorage.setItem(LAST_OPEN_KEY, String(t)); } catch { /* optional */ } },
  getOutsideSince: () => { try { return Number(localStorage.getItem(OUTSIDE_KEY)) || null; } catch { return null; } },
  setOutsideSince: (t) => { try { if (t) localStorage.setItem(OUTSIDE_KEY, String(t)); else localStorage.removeItem(OUTSIDE_KEY); } catch { /* optional */ } },
  clear: () => { try { localStorage.removeItem(LAST_OPEN_KEY); localStorage.removeItem(OUTSIDE_KEY); } catch { /* optional */ } },
};

// Signs staff out once they have left the clinic (see lib/presence.js). A Super Admin, and a branch
// with no location set, are never signed out by location.
function useClinicPresence(currentUser, locationsCol, onLeft) {
  const [countdown, setCountdown] = useState(null);
  const [locationOff, setLocationOff] = useState(false);

  const exempt = currentUser?.role === "Super Admin";
  const loc = exempt ? null : locationsCol.data?.find((l) => l.id === currentUser?.location_id);
  const fenced = loc?.lat != null && loc?.lng != null;
  const clinicLat = fenced ? Number(loc.lat) : null;
  const clinicLng = fenced ? Number(loc.lng) : null;
  const radius = Number(loc?.radius_meters) || 300;
  const knowBranch = exempt || !!loc;

  useEffect(() => {
    setCountdown(null);
    setLocationOff(false);
    if (!currentUser?.id || !knowBranch) return undefined;
    if (!fenced) return undefined;
    if (!navigator.geolocation) { onLeft("no_location"); return undefined; }
    return watchPresence({
      clinic: { lat: clinicLat, lng: clinicLng, radius },
      geo: navigator.geolocation,
      memory: presenceMemory,
      onCountdown: setCountdown,
      onLeft,
      onLocationOff: setLocationOff,
    });
  }, [currentUser?.id, knowBranch, fenced, clinicLat, clinicLng, radius, onLeft]);

  return { countdown, locationOff };
}

/* ----------------------------- shared UI bits ----------------------------- */

function Shell({ children }) {
  return (
    <div id="app-root" style={{ background: PAGE_BG, minHeight: "100dvh", fontFamily: "'Poppins', system-ui, sans-serif", color: INK }}>
      {children}
    </div>
  );
}

function TopBar({ title, subtitle, onSettings, children }) {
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

function Card({ children, style, flat, ...rest }) {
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

function SkeletonList({ count = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} rows={2} />
      ))}
    </div>
  );
}

function Stat({ icon, label, value, color, sub }) {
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

function FAB({ onClick, label = "Add" }) {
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
function useMore(list, key, step = 40) {
  const [state, setState] = useState({ key, n: step });
  const n = state.key === key ? state.n : step;
  const button = list.length > n
    ? <GhostButton color={MUTE} onClick={() => setState({ key, n: n + step })}>Show more ({list.length - n} left)</GhostButton>
    : null;
  return [list.slice(0, n), button];
}

function Sheet({ title, onClose, children, onBack }) {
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

function Field({ label, children, style }) {
  return (
    <div style={{ marginBottom: 12, ...style }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: MUTE, marginBottom: 5 }}>{label}</div>
      {children}
    </div>
  );
}

// Carved fields with a hairline edge, so they stay findable in bright light.
// Keeps the teal focus ring from the global input:focus CSS.
const inputStyle = {
  width: "100%", padding: "11px 12px", borderRadius: 14, border: "1px solid rgba(29,116,120,0.3)",
  fontSize: 15, outline: "none", boxSizing: "border-box", fontFamily: "inherit",
  background: SURFACE, color: INK,
  boxShadow: "inset 3px 3px 7px #a9c2c2, inset -3px -3px 7px #ffffff",
  transition: "border-color 0.15s, box-shadow 0.15s",
};

function Input(props) { return <input {...props} style={{ ...inputStyle, ...(props.style || {}) }} />; }
function Select({ options, ...props }) {
  return (
    <select {...props} style={{ ...inputStyle, ...(props.style || {}) }}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
function TextArea(props) { return <textarea {...props} style={{ ...inputStyle, minHeight: 70, resize: "vertical", ...(props.style || {}) }} />; }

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
function ToggleRow({ label, sub, on, onChange }) {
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

function PrimaryButton({ children, onClick, disabled, color, teal }) {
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

function GhostButton({ children, onClick, color = MUTE }) {
  return (
    <TapButton onClick={onClick} style={{ width: "100%", background: "none", border: "none", color, fontWeight: 700, fontSize: 13.5, padding: "12px 0 2px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
      {children}
    </TapButton>
  );
}

function ErrorBanner({ message }) {
  if (!message) return null;
  return <div style={{ background: `${RED}14`, color: RED_TEXT, fontSize: 12.5, fontWeight: 600, padding: "10px 14px", borderRadius: 12, marginBottom: 10 }}>{message}</div>;
}

function EmptyState({ icon, text, sub, col }) {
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

function SearchBar({ value, onChange, placeholder }) {
  return (
    <div data-nodirty style={{ position: "relative", marginBottom: 12 }}>
      <Search size={16} color="#2b7a7e" style={{ position: "absolute", left: 12, top: 13 }} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ ...inputStyle, paddingLeft: 36, border: "1.5px solid #2b7a7e" }} />
    </div>
  );
}

function Row({ label, value, color, bold }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: `1px solid #ebf4f4`, fontSize: 13.5 }}>
      <span style={{ color: MUTE }}>{label}</span>
      <span style={{ fontWeight: bold ? 800 : 700, color: color || INK }}>{value}</span>
    </div>
  );
}

function LockedRow({ label }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: `1px solid #ebf4f4`, fontSize: 13.5 }}>
      <span style={{ color: MUTE }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 4, color: FAINT, fontWeight: 700 }}><Lock size={12} /> Admin only</span>
    </div>
  );
}

function RoleBadge({ role }) {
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

function Avatar({ name, role, size = 38 }) {
  const admin = isAdminTier(role);
  return (
    <div style={{ width: size, height: size, borderRadius: size / 2, flexShrink: 0, background: admin ? `${RED}18` : `${TEAL}22`, color: admin ? RED_TEXT : TEAL_TEXT, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: size * 0.42 }}>
      {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
  );
}

/* ----------------------------- Nav items (shared) ----------------------------- */

const NAV_ITEMS = [
  { id: "dashboard", icon: LayoutDashboard, label: "Home" },
  { id: "inventory", icon: Package, label: "Stock" },
  { id: "visits", icon: Stethoscope, label: "Visits" },
  { id: "finance", icon: Wallet, label: "Finance" },
  { id: "patients", icon: Users, label: "Patients" },
  { id: "report", icon: FileBarChart, label: "Report" },
];
// Admins and Super Admins have Executive Reports where other staff have Report.
const navItemsFor = (role) => (isAdminTier(role) ? NAV_ITEMS.map((it) => (it.id === "report" ? { ...it, label: "Reports", fullLabel: "Executive Reports" } : it)) : NAV_ITEMS);

/* ----------------------------- Bottom Nav (mobile) ----------------------------- */

function BottomNav({ tab, setTab, role }) {
  return (
    <div className="app-no-print fm-bottom-nav" style={{ position: "fixed", bottom: "env(safe-area-inset-bottom, 0px)", left: "50%", transform: "translateX(-50%)", width: "calc(100% - 1.5rem)", zIndex: 40 }}>
      <nav style={{ background: SURFACE, borderRadius: 26, padding: "8px 12px 10px", display: "flex", justifyContent: "space-around", alignItems: "center", boxShadow: SHADOW_CARD + ", 0 16px 40px -12px rgba(26,26,46,0.22)", width: "100%" }}>
      {navItemsFor(role).map((it) => {
        const active = tab === it.id;
        const Icon = it.icon;
        return (
          <button key={it.id} onClick={() => { haptic(); setTab(it.id); }} style={{ background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", color: active ? RED_TEXT : FAINT, flex: 1, padding: "4px 0", fontFamily: "inherit", position: "relative" }}>
            <span style={{ width: 44, height: 44, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", background: SURFACE, boxShadow: active ? SHADOW_INSET : SHADOW_SOFT, transition: "box-shadow 0.18s ease" }}>
              <Icon size={21} strokeWidth={active ? 2.4 : 2} />
            </span>
            <span style={{ fontSize: 10.5, fontWeight: active ? 700 : 500 }}>{it.label}</span>
            {active && <span style={{ position: "absolute", bottom: -2, width: 5, height: 5, borderRadius: "50%", background: TEAL }} />}
          </button>
        );
      })}
      </nav>
    </div>
  );
}

/* ----------------------------- Sidebar (desktop/tablet) ----------------------------- */

function Sidebar({ tab, setTab, currentUser, onSettings, onLogout, waitingCount }) {
  const nav = navItemsFor(currentUser?.role);
  const items = canViewClinical(currentUser?.role)
    ? [nav[0], { id: "waiting", icon: Armchair, label: "Waiting room", count: waitingCount }, ...nav.slice(1)]
    : nav;
  return (
    <aside className="app-no-print fm-sidebar" style={{
      width: 256, flexShrink: 0, background: PAGE_BG, height: "100dvh", position: "sticky", top: 0,
      flexDirection: "column", zIndex: 40,
      boxShadow: SHADOW_CARD,
    }}>
      {/* Brand lockup */}
      <div style={{ padding: "22px 20px 16px", borderBottom: `1px solid ${SUBTLE}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ClinigramMark size={32} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: INK, letterSpacing: "-0.02em", lineHeight: 1.15 }}>Clinigram</div>
            <div style={{ fontSize: 9.5, letterSpacing: 0.8, color: MUTE, fontWeight: 700, textTransform: "uppercase" }}>Facility Manager</div>
          </div>
        </div>
        {currentUser && (
          <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 9 }}>
            <Avatar name={currentUser.name} role={currentUser.role} size={34} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: INK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{currentUser.name}</div>
              <RoleBadge role={currentUser.role} />
            </div>
          </div>
        )}
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: "12px 12px", overflowY: "auto" }}>
        {items.map((it) => {
          const active = tab === it.id;
          const Icon = it.icon;
          return (
            <button key={it.id} onClick={() => setTab(it.id)} style={{
              width: "100%", display: "flex", alignItems: "center", gap: 10,
              background: active ? RED : "transparent",
              border: "none", borderRadius: 12, padding: "8px 12px", marginBottom: 2,
              cursor: "pointer", color: active ? WHITE : MUTE,
              fontWeight: active ? 700 : 600, fontSize: 13.5,
              boxShadow: active ? SHADOW_CTA : "none",
              transition: "background 0.15s, color 0.15s, box-shadow 0.15s",
              fontFamily: "inherit", letterSpacing: active ? "-0.01em" : "normal",
            }}
            onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = SUBTLE; }}
            onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
            >
              <span style={{ width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: active ? "rgba(255,255,255,0.18)" : SURFACE, boxShadow: active ? "none" : SHADOW_SOFT, flexShrink: 0, transition: "box-shadow 0.15s" }}>
                <Icon size={17} strokeWidth={active ? 2.4 : 2} />
              </span>
              {it.fullLabel || it.label}
              {it.count > 0 && <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, background: active ? WHITE : RED, color: active ? RED_TEXT : WHITE, borderRadius: 999, padding: "1px 7px" }}>{it.count}</span>}
            </button>
          );
        })}
      </nav>

      {/* Footer actions */}
      <div style={{ padding: "12px 12px 20px", borderTop: `1px solid ${SUBTLE}` }}>
        {onSettings && (
          <button onClick={onSettings} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", borderRadius: 12, padding: "9px 14px", cursor: "pointer", color: MUTE, fontWeight: 600, fontSize: 13.5, fontFamily: "inherit", marginBottom: 2 }}
            onMouseEnter={(e) => { e.currentTarget.style.background = SUBTLE; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            <Settings size={17} /> Settings
          </button>
        )}
        {onLogout && (
          <button onClick={onLogout} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", borderRadius: 12, padding: "9px 14px", cursor: "pointer", color: MUTE, fontWeight: 600, fontSize: 13.5, fontFamily: "inherit" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = SUBTLE; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            <LogOut size={17} /> Sign out
          </button>
        )}
      </div>
    </aside>
  );
}

/* ----------------------------- Auth ----------------------------- */

function RoleSelect({ value, customValue, onChange, onCustomChange }) {
  return (
    <>
      <Select value={value} onChange={(e) => onChange(e.target.value)} options={ROLE_OPTIONS} />
      {value === "Other" && <Input style={{ marginTop: 8 }} value={customValue} onChange={(e) => onCustomChange(e.target.value)} placeholder="Type role title" />}
    </>
  );
}

function CreateAdminScreen({ onDone }) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) { setError("Enter your name"); return; }
    if (pin.length < 4) { setError("PIN must be at least 4 digits"); return; }
    if (pin !== pin2) { setError("PINs don't match"); return; }
    setBusy(true);
    try {
      const r = await api.post("/api/auth/setup-admin", { name: name.trim(), pin });
      setToken(r.token);
      onDone(r.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", background: RED, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: SURFACE, borderRadius: 26, padding: 28, width: "100%", maxWidth: 360, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><ClinigramMark size={48} /></div>
        <div style={{ fontWeight: 800, fontSize: 17, color: INK, marginBottom: 2 }}>Welcome to Clinigram Facility Manager</div>
        <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 18 }}>Set up the first Admin account for your facility</div>
        <div style={{ textAlign: "left" }}>
          <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" /></Field>
          <Field label="Set a PIN"><Input type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setError(""); }} placeholder="At least 4 digits" /></Field>
          <Field label="Confirm PIN"><Input type="password" inputMode="numeric" maxLength={8} value={pin2} onChange={(e) => { setPin2(e.target.value.replace(/\D/g, "")); setError(""); }} /></Field>
        </div>
        {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}
        <PrimaryButton onClick={submit} color={RED} disabled={busy}><ShieldCheck size={15} /> {busy ? "Creating..." : "Create Admin account"}</PrimaryButton>
        <div style={{ fontSize: 11, color: FAINT, marginTop: 14, lineHeight: 1.5 }}>
          As Admin, you'll be the only one who can see total revenue figures, manage staff accounts,
          set service prices, and delete transactions — everyone else can still log activity.
        </div>
      </div>
    </div>
  );
}

/* ── Biometric helpers ─────────────────────────────────────────────────────── */
const BIO_KEY = (staffId) => `cg_bio_${staffId}`;

async function isBiometricAvailable() {
  try {
    return !!(window.PublicKeyCredential &&
      await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

function getBioRecord(staffId) {
  try { return JSON.parse(localStorage.getItem(BIO_KEY(staffId)) || "null"); } catch { return null; }
}

function b64ToUint8(b64) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
function uint8ToB64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

async function enrollBiometric(staffId, staffName) {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "Clinigram FM", id: window.location.hostname },
      user: {
        id: new TextEncoder().encode(staffId),
        name: staffName,
        displayName: staffName,
      },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      timeout: 60000,
    },
  });
  const credId = uint8ToB64(cred.rawId);
  const existing = getBioRecord(staffId) || {};
  localStorage.setItem(BIO_KEY(staffId), JSON.stringify({ ...existing, credId }));
  return credId;
}

async function triggerBiometric(staffId) {
  const rec = getBioRecord(staffId);
  if (!rec?.credId) throw new Error("No biometric enrolled");
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [{ type: "public-key", id: b64ToUint8(rec.credId) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  return rec.token || null;
}

function saveBioToken(staffId, token) {
  const rec = getBioRecord(staffId);
  if (rec) localStorage.setItem(BIO_KEY(staffId), JSON.stringify({ ...rec, token }));
}

function removeBioEnrollment(staffId) {
  localStorage.removeItem(BIO_KEY(staffId));
}
/* ─────────────────────────────────────────────────────────────────────────── */

async function getLocation(role) {
  if (role === "Super Admin") return { lat: null, lng: null };
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, maximumAge: 0 })
    );
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch { return { lat: null, lng: null }; }
}

// After the finger or face check: sign in with the saved key, at the clinic only.
async function redeemFingerprint(staff, saved) {
  const r = await biometricSignIn(saved, await getLocation(staff.role));
  setToken(r.token);
  saveBioToken(staff.id, r.bioToken);
  return r.user;
}

// The shift, in order, then the things worth knowing. Each line is [icon, text].
const HOW_STEPS = [
  { title: "Start your shift", tone: TEAL_TEXT, lines: [
    [MapPin, "Be at the clinic with your location on."],
    [Fingerprint, "Tap your name, then use your PIN or fingerprint. That is your time-in."],
  ] },
  { title: "While you work", tone: TEAL_TEXT, lines: [
    [Smartphone, "Keep the app open. It can only check where you are while it is on screen."],
    [MapPin, "Keep location on. If it goes off, you have 30 minutes to turn it back on."],
    [Timer, "Away from the clinic for 30 minutes? You are signed out."],
  ] },
  { title: "Before you leave", tone: RED_TEXT, lines: [
    [LogOut, "Sign out: open Settings, then tap Switch user / sign out."],
    [CalendarClock, "If you don't, your next shift may have no time-in."],
  ] },
];
const HOW_SAFE = [
  [Users, "Check your own name is showing before you record anything."],
  [Lock, "Never share your PIN or let someone work under your name."],
  [ShieldCheck, "On a shared phone or computer, sign out as soon as you finish."],
];
const HOW_HELP = [
  ["Location is off", "Turn location on in your phone settings and allow it for this app."],
  ["You must be at the clinic", "Move near a window or step outside for a better signal, then try again."],
  ["Forgot your PIN, or fingerprint not working", "Ask an Admin."],
];

function HowLine({ icon: Icon, tone, children }) {
  return (
    <div style={{ display: "flex", gap: 11, alignItems: "flex-start", padding: "7px 0" }}>
      <div style={{ width: 32, height: 32, borderRadius: 11, background: SURFACE, boxShadow: SHADOW_CHIP, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={16} color={tone} aria-hidden="true" />
      </div>
      <div style={{ fontSize: 13.5, color: INK, lineHeight: 1.45, paddingTop: 6 }}>{children}</div>
    </div>
  );
}

function HowHeading({ children }) {
  return <h3 style={{ margin: "22px 4px 10px", fontSize: 11.5, fontWeight: 800, color: MUTE, letterSpacing: "0.08em", textTransform: "uppercase" }}>{children}</h3>;
}

// On a computer the page gets a wide window with the three steps side by side. The rules live
// here so that they apply on the sign-in screen too.
const HOW_CSS = `
  @media (min-width: 900px) {
    .fm-sheet:has(.how-page) { max-width: min(1120px, 94vw) !important; max-height: 92dvh !important; margin: auto !important; border-radius: 24px !important; }
    .how-page { zoom: 1.12; }
    .how-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .how-steps > li { flex-direction: column; }
    .how-steps .how-connector { display: none; }
    .how-steps .how-body { display: flex; flex-direction: column; padding-top: 10px; }
    .how-steps .how-body > div { flex: 1; }
    .how-rest { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  }
`;

function HowToUse() {
  return (
    <div className="how-page" style={{ textAlign: "left", paddingBottom: 4 }}>
      <style>{HOW_CSS}</style>
      <div style={{ background: `linear-gradient(135deg, ${RED}, ${RED_TEXT})`, borderRadius: "24px 24px 24px 10px", padding: "18px 20px", boxShadow: SHADOW_CTA, display: "flex", alignItems: "center", gap: 14, color: WHITE, marginBottom: 20 }}>
        <ClinigramMark size={46} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.25 }}>Your shift in 3 steps</div>
          <div style={{ fontSize: 12.5, opacity: 0.95, marginTop: 3 }}>Sign in, keep it open, sign out.</div>
        </div>
      </div>

      <ol className="how-steps" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {HOW_STEPS.map((step, i) => (
          <li key={step.title} style={{ display: "flex", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div aria-hidden="true" style={{ width: 34, height: 34, borderRadius: "50%", background: step.tone, boxShadow: SHADOW_CHIP, color: WHITE, fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              {i < HOW_STEPS.length - 1 && <div className="how-connector" style={{ flex: 1, width: 3, borderRadius: 2, background: LINE, margin: "6px 0" }} />}
            </div>
            <div className="how-body" style={{ flex: 1, minWidth: 0, paddingBottom: 16 }}>
              <Card style={{ padding: "14px 16px" }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: step.tone, marginBottom: 4 }}>{step.title}</div>
                {step.lines.map(([icon, text]) => <HowLine key={text} icon={icon} tone={step.tone}>{text}</HowLine>)}
              </Card>
            </div>
          </li>
        ))}
      </ol>

      <div style={{ background: INK, color: WHITE, borderRadius: "24px 24px 10px 24px", padding: "16px 18px", boxShadow: SHADOW_SOFT, display: "flex", gap: 13, alignItems: "flex-start" }}>
        <Moon size={26} color={TEAL} aria-hidden="true" style={{ flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 14.5 }}>On night duty?</div>
          <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 3, opacity: 0.92 }}>Use the clinic computer. Keep the app open and do not let the computer sleep. If the app cannot be reached for 30 minutes, you are signed out. Sign out before you leave in the morning.</div>
        </div>
      </div>

      <div className="how-rest">
      <section>
      <HowHeading>Keep records right</HowHeading>
      <Card style={{ padding: "10px 16px" }}>
        {HOW_SAFE.map(([icon, text]) => <HowLine key={text} icon={icon} tone={TEAL_TEXT}>{text}</HowLine>)}
      </Card>

      </section>
      <section>
      <HowHeading>If you get stuck</HowHeading>
      {HOW_HELP.map(([problem, fix]) => (
        <Card key={problem} flat style={{ marginBottom: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: INK }}>{problem}</div>
          <div style={{ fontSize: 12.5, color: MUTE, lineHeight: 1.45, marginTop: 3 }}>{fix}</div>
        </Card>
      ))}
      </section>
      </div>
    </div>
  );
}

function UserSelectScreen({ staffList, branch, onPick, onBioLogin }) {
  const [showHelp, setShowHelp] = useState(false);
  const active = staffList.filter((u) => u.active);
  const [showRoster, setShowRoster] = useState(false);
  const [bioUser, setBioUser] = useState(null);
  const [bioError, setBioError] = useState("");

  const handleBioTap = async (u, e) => {
    e.stopPropagation();
    haptic();
    setBioUser(u.id);
    setBioError("");
    try {
      const token = await triggerBiometric(u.id);
      if (!token) { setBioError("Session expired — sign in with PIN"); setBioUser(null); return; }
      await onBioLogin(u, token);
    } catch (err) {
      setBioError(err.name === "NotAllowedError" ? "Biometric cancelled" : (err.message || "Biometric failed"));
    } finally {
      setBioUser(null);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", background: RED, padding: "40px 20px" }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}><ClinigramMark size={48} /></div>
      <div style={{ textAlign: "center", color: WHITE, fontWeight: 800, fontSize: 17, marginBottom: 2 }}>Who's on duty?</div>
      <div style={{ textAlign: "center", color: "rgba(255,255,255,0.85)", fontSize: 12.5, marginBottom: 20 }}>Select your name to sign in</div>
      {showRoster && <PublicRosterSheet branch={branch} onClose={() => setShowRoster(false)} />}
      {showHelp && <Sheet title="How to use CFM" onClose={() => setShowHelp(false)}><HowToUse /></Sheet>}
      {bioError && (
        <div style={{ maxWidth: 360, margin: "-10px auto 12px", textAlign: "center", color: "rgba(255,255,255,0.95)", fontSize: 13, fontWeight: 600, background: "rgba(0,0,0,0.18)", borderRadius: 10, padding: "8px 14px" }}>
          {bioError}
        </div>
      )}
      <div style={{ maxWidth: 360, margin: "0 auto" }}>
        <button type="button" onClick={() => { haptic(); setShowRoster(true); }} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: SURFACE, color: RED_TEXT, border: "none", boxShadow: SHADOW_ON_RED, borderRadius: 999, padding: "12px 14px", marginBottom: 16, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700 }}>
          <CalendarDays size={17} /> View duty roster
        </button>
        <button type="button" onClick={() => { haptic(); setShowHelp(true); }} style={{ display: "block", margin: "-6px auto 14px", background: "none", border: "none", color: WHITE, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, padding: 8 }}>
          How to use CFM
        </button>
        {active.map((u) => {
          const hasBio = !!getBioRecord(u.id)?.credId;
          return (
            <button key={u.id} onClick={() => onPick(u)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: SURFACE, border: "none", borderRadius: 18, padding: "12px 14px", marginBottom: 14, cursor: "pointer", boxShadow: SHADOW_ON_RED }}>
              <Avatar name={u.name} role={u.role} />
              <div style={{ textAlign: "left", flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5, color: INK }}>{u.name}</div>
                <RoleBadge role={u.role} />
              </div>
              {hasBio ? (
                <button onClick={(e) => handleBioTap(u, e)} disabled={bioUser === u.id} style={{ background: RED, border: "none", borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, opacity: bioUser === u.id ? 0.6 : 1 }}>
                  <Fingerprint size={18} color={WHITE} />
                </button>
              ) : (
                <ChevronRight size={17} color={FAINT} />
              )}
            </button>
          );
        })}
        {active.length === 0 && <div style={{ textAlign: "center", color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 20 }}>No active accounts. Ask an Admin to reactivate your account.</div>}
      </div>
    </div>
  );
}

function PinEntryScreen({ user, onSuccess, onBack }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [enrollPrompt, setEnrollPrompt] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [pendingBio, setPendingBio] = useState(null);
  const signingIn = useRef(false);

  const hasBio = !!getBioRecord(user.id)?.credId;

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable);
  }, []);

  const submit = async () => {
    if (signingIn.current) return;
    signingIn.current = true;
    setBusy(true); setError("");
    try {
      const { lat, lng } = await getLocation(user.role);
      const r = await api.post("/api/auth/login", { staffId: user.id, pin, lat, lng });
      setToken(r.token);
      saveBioToken(user.id, r.bioToken);
      if (bioAvailable && !hasBio) {
        setPendingBio(r.bioToken);
        setPendingUser(r.user);
        setEnrollPrompt(true);
      } else {
        onSuccess(r.user);
      }
    } catch (e) {
      setError(e.message); setPin("");
    } finally {
      signingIn.current = false;
      setBusy(false);
    }
  };

  const triggerBio = async () => {
    setBusy(true); setError("");
    try {
      const token = await triggerBiometric(user.id);
      if (!token) { setError("Session expired — sign in with PIN"); setBusy(false); return; }
      onSuccess(await redeemFingerprint(user, token));
    } catch (err) {
      setError(err.name === "NotAllowedError" ? "Biometric cancelled" : (err.message || "Biometric failed"));
      setBusy(false);
    }
  };

  const doEnroll = async () => {
    try {
      await enrollBiometric(user.id, user.name);
      saveBioToken(user.id, pendingBio);
    } catch { /* user declined or not available — that's fine */ }
    setEnrollPrompt(false);
    onSuccess(pendingUser);
  };

  if (enrollPrompt) {
    return (
      <div style={{ minHeight: "100dvh", background: RED, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ background: SURFACE, borderRadius: 26, padding: 28, width: "100%", maxWidth: 360, textAlign: "center" }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, background: "#FFF0EF", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
            <Fingerprint size={30} color={RED} />
          </div>
          <div style={{ fontWeight: 800, fontSize: 16, color: INK, marginBottom: 8 }}>Enable biometric login?</div>
          <div style={{ fontSize: 13, color: MUTE, lineHeight: 1.5, marginBottom: 20 }}>
            Sign in next time with Face ID or your fingerprint — no PIN needed.
          </div>
          <PrimaryButton onClick={doEnroll} color={RED}><Fingerprint size={15} /> Enable</PrimaryButton>
          <GhostButton onClick={() => { setEnrollPrompt(false); onSuccess(pendingUser); }} style={{ marginTop: 10, width: "100%" }}>Not now</GhostButton>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", background: RED, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, position: "relative" }}>
      <div style={{ background: SURFACE, borderRadius: 26, padding: 28, width: "100%", maxWidth: 360, textAlign: "center", position: "relative" }}>
        <button className="neu-press" aria-label="Back" onClick={onBack} style={{ position: "absolute", top: 14, left: 14, background: SURFACE, boxShadow: SHADOW_CHIP, border: "none", borderRadius: 9, padding: 6, cursor: "pointer" }}><ArrowLeft size={16} color={MUTE} /></button>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><Avatar name={user.name} role={user.role} size={52} /></div>
        <div style={{ fontWeight: 800, fontSize: 16, color: INK }}>{user.name}</div>
        <div style={{ marginBottom: 16 }}><RoleBadge role={user.role} /></div>
        {hasBio && (
          <button onClick={triggerBio} disabled={busy} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: RED, color: WHITE, border: "none", borderRadius: 12, padding: "13px 0", fontSize: 14.5, fontWeight: 700, cursor: "pointer", marginBottom: 16, opacity: busy ? 0.7 : 1 }}>
            <Fingerprint size={18} /> Use Face ID / Fingerprint
          </button>
        )}
        <Input type="password" inputMode="numeric" maxLength={8} placeholder="Enter your PIN" value={pin} autoFocus={!hasBio}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setError(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          style={{ textAlign: "center", fontSize: 20, letterSpacing: 6, marginBottom: 10 }} />
        {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}
        <PrimaryButton onClick={submit} color={RED} disabled={busy}><Lock size={15} /> {busy ? "Checking..." : "Sign in with PIN"}</PrimaryButton>
      </div>
    </div>
  );
}

function ConnectionError({ onRetry }) {
  return (
    <div style={{ minHeight: "100dvh", background: RED, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: SURFACE, borderRadius: 26, padding: 28, width: "100%", maxWidth: 360, textAlign: "center" }}>
        <WifiOff size={36} color={RED} style={{ marginBottom: 10 }} />
        <div style={{ fontWeight: 800, fontSize: 16, color: INK, marginBottom: 6 }}>Can't reach the server</div>
        <div style={{ fontSize: 13, color: MUTE, marginBottom: 16, lineHeight: 1.5 }}>
          Check your internet connection. If this is the first request in a while, the free server
          may just be waking up — this can take up to a minute.
        </div>
        <PrimaryButton onClick={onRetry} color={RED}>Try again</PrimaryButton>
      </div>
    </div>
  );
}

function BranchSelectScreen({ locations, onPick }) {
  return (
    <div style={{ minHeight: "100dvh", background: RED, padding: "40px 20px" }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}><ClinigramMark size={48} /></div>
      <div style={{ textAlign: "center", color: WHITE, fontWeight: 800, fontSize: 17, marginBottom: 2 }}>Select branch</div>
      <div style={{ textAlign: "center", color: "rgba(255,255,255,0.85)", fontSize: 12.5, marginBottom: 20 }}>Which location are you signing in from?</div>
      <div style={{ maxWidth: 360, margin: "0 auto" }}>
        {locations.map((loc) => (
          <button key={loc.id} onClick={() => onPick(loc)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "#edf6f6", border: "none", borderRadius: 14, padding: "14px 16px", marginBottom: 10, cursor: "pointer" }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "#EAF8F8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <LayoutDashboard size={18} color={TEAL} />
            </div>
            <div style={{ textAlign: "left", flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, color: INK }}>{loc.name}</div>
              {loc.address && <div style={{ fontSize: 11.5, color: MUTE, marginTop: 1 }}>{loc.address}</div>}
            </div>
            <ChevronRight size={17} color={FAINT} />
          </button>
        ))}
      </div>
    </div>
  );
}

function AuthGate({ onLogin }) {
  const [locations, setLocations] = useState(null);
  const [branch, setBranch] = useState(null);
  const [staffList, setStaffList] = useState(null);
  const [picked, setPicked] = useState(null);
  const [connErr, setConnErr] = useState(false);

  const loadLocations = useCallback(async () => {
    try {
      const locs = await api.get("/api/locations");
      setLocations(locs);
      setConnErr(false);
      // Single branch — skip picker
      if (locs.length === 1) setBranch(locs[0]);
    } catch (e) {
      setConnErr(true);
    }
  }, []);

  const [unregistered, setUnregistered] = useState(false);
  const [code, setCode] = useState("");
  const loadStaff = useCallback(async (loc) => {
    try {
      const rows = await api.get(`/api/staff?location_id=${loc.id}`);
      setStaffList(rows);
      setUnregistered(false);
    } catch (e) {
      if (e.deviceRequired) setUnregistered(true);
      else setConnErr(true);
    }
  }, []);

  useEffect(() => { loadLocations(); }, [loadLocations]);
  useEffect(() => { if (branch) loadStaff(branch); }, [branch, loadStaff]);

  const retry = () => { setConnErr(false); setLocations(null); setBranch(null); setStaffList(null); loadLocations(); };

  if (connErr) return <ConnectionError onRetry={retry} />;
  if (locations === null) {
    return <BrandLoader onRed label="Connecting to Clinigram" />;
  }
  // No locations yet — first-run setup
  if (locations.length === 0) return <CreateAdminScreen onDone={onLogin} />;
  // Multi-branch: show picker first
  if (!branch) return <BranchSelectScreen locations={locations} onPick={setBranch} />;
  if (unregistered) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: PAGE_BG }}>
        <div style={{ width: "100%", maxWidth: 360 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: INK, marginBottom: 8 }}>This device isn't registered</div>
          <div style={{ fontSize: 13.5, color: MUTE, marginBottom: 14, lineHeight: 1.5 }}>Ask an Admin for a device code (Settings, then “Code for another device”) and paste it here.</div>
          <Field label="Device code"><TextArea value={code} onChange={(e) => setCode(e.target.value)} /></Field>
          <PrimaryButton color={RED} disabled={!code.trim()} onClick={() => { setDeviceCode(code); loadStaff(branch); }}>Register this device</PrimaryButton>
        </div>
      </div>
    );
  }
  if (staffList === null) {
    return <BrandLoader onRed label="Loading staff" />;
  }
  if (staffList.length === 0) {
    return <CreateAdminScreen onDone={onLogin} />;
  }
  const handleBioLogin = async (u, token) => {
    try {
      onLogin(await redeemFingerprint(u, token));
    } catch (e) {
      if (e.status !== 401) throw e; // e.g. not at the clinic: say so, and keep the fingerprint
      removeBioEnrollment(u.id);
      setPicked(u);
    }
  };

  if (picked) {
    return <PinEntryScreen user={picked} onBack={() => setPicked(null)} onSuccess={onLogin} />;
  }
  return <UserSelectScreen staffList={staffList} branch={branch} onPick={setPicked} onBioLogin={handleBioLogin} />;
}

/* ----------------------------- Manage Users (Admin) ----------------------------- */

const CLINICAL_ROLES = ["Doctor", "Nurse", "Pharmacist", "Lab Scientist", "Paramedic"];
const DOC_TYPE_LABELS = {
  practice_license: "Practice License",
  degree_certificate: "Degree Certificate",
  id_card: "ID Card",
  training_certificate: "Training Certificate",
};

function CredentialStatusBadge({ status }) {
  const colors = { pending: "#F59E0B", verified: TEAL, rejected: RED };
  return (
    <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", background: colors[status] || MUTE, borderRadius: 6, padding: "2px 7px" }}>
      {status.toUpperCase()}
    </span>
  );
}

function StaffCredentials({ staffId, staffRole, currentUser }) {
  const [creds, setCreds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ documentType: "practice_license", licenseNumber: "", issuingBody: "", issueDate: "", expiryDate: "" });
  const [file, setFile] = useState(null);

  const canAdmin = isAdminTier(currentUser.role);

  const refresh = useCallback(async () => {
    try { setCreds(await api.get(`/api/staff/${staffId}/credentials`)); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [staffId]);

  useEffect(() => { refresh(); }, [refresh]);

  const upload = async () => {
    if (!file) { setError("Select a file first."); return; }
    setUploading(true); setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("documentType", form.documentType);
      if (form.licenseNumber) fd.append("licenseNumber", form.licenseNumber);
      if (form.issuingBody) fd.append("issuingBody", form.issuingBody);
      if (form.issueDate) fd.append("issueDate", form.issueDate);
      if (form.expiryDate) fd.append("expiryDate", form.expiryDate);
      const token = getToken();
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiBase}/api/staff/${staffId}/credentials`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) { const j = await res.json(); noteSignedOut(j, token); throw new Error(j.error || "Upload failed"); }
      setShowUpload(false); setFile(null); setForm({ documentType: "practice_license", licenseNumber: "", issuingBody: "", issueDate: "", expiryDate: "" });
      await refresh();
    } catch (e) { setError(e.message); }
    finally { setUploading(false); }
  };

  const verify = async (credId, status) => {
    if (status === "rejected" && !rejectionReason.trim()) { setError("Enter a rejection reason."); return; }
    try {
      await api.put(`/api/credentials/${credId}/verify`, { status, rejection_reason: rejectionReason.trim() || undefined });
      setVerifyingId(null); setRejectionReason("");
      await refresh();
    } catch (e) { setError(e.message); }
  };

  const openDoc = async (credId) => {
    // Open the tab synchronously inside the click event so the browser doesn't
    // treat it as a popup. Navigate it to the signed URL once the API responds.
    const tab = window.open("", "_blank");
    try {
      const { url } = await api.get(`/api/credentials/${credId}/document`);
      tab.location.href = url;
    } catch (e) { tab.close(); setError(e.message); }
  };

  if (!CLINICAL_ROLES.includes(staffRole)) return null;

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ fontWeight: 700, fontSize: 13, color: MUTE, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>Credentials</div>
      {error && <div style={{ color: RED_TEXT, fontSize: 12, marginBottom: 8 }}>{error}</div>}
      {loading ? <div role="status" aria-label="Loading"><SkeletonList count={1} /></div> : (
        <>
          {creds.length === 0 && <div style={{ fontSize: 12, color: FAINT, marginBottom: 8 }}>No credentials uploaded yet.</div>}
          {creds.map((c) => (
            <div key={c.id} style={{ border: `1px solid ${LINE}`, borderRadius: 10, padding: "10px 12px", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{DOC_TYPE_LABELS[c.document_type] || c.document_type}</div>
                <CredentialStatusBadge status={c.verification_status} />
              </div>
              {c.license_number && <div style={{ fontSize: 11.5, color: MUTE, marginTop: 3 }}>License: {c.license_number}</div>}
              {c.issuing_body && <div style={{ fontSize: 11.5, color: MUTE }}>Issued by: {c.issuing_body}</div>}
              {c.expiry_date && <div style={{ fontSize: 11.5, color: MUTE }}>Expires: {c.expiry_date?.slice(0, 10)}</div>}
              {c.verification_status === "rejected" && c.rejection_reason && (
                <div style={{ fontSize: 11.5, color: RED_TEXT, marginTop: 4 }}>Rejected: {c.rejection_reason}</div>
              )}
              {c.verification_status === "verified" && c.verified_by_name && (
                <div style={{ fontSize: 11, color: FAINT, marginTop: 2 }}>Verified by {c.verified_by_name}</div>
              )}
              {canAdmin && (
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <TapButton onClick={() => openDoc(c.id)} style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: 0 }}>View document</TapButton>
                  {c.verification_status === "pending" && (
                    verifyingId === c.id ? (
                      <div style={{ flex: 1 }}>
                        <Input placeholder="Rejection reason (if rejecting)" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} style={{ marginBottom: 6 }} />
                        <div style={{ display: "flex", gap: 8 }}>
                          <TapButton onClick={() => verify(c.id, "verified")} style={{ fontSize: 12, color: "#fff", background: TEAL_TEXT, border: "none", borderRadius: 7, padding: "5px 12px", cursor: "pointer", fontWeight: 700 }}>Approve</TapButton>
                          <TapButton onClick={() => verify(c.id, "rejected")} style={{ fontSize: 12, color: "#fff", background: RED, border: "none", borderRadius: 7, padding: "5px 12px", cursor: "pointer", fontWeight: 700 }}>Reject</TapButton>
                          <button onClick={() => setVerifyingId(null)} style={{ fontSize: 12, color: FAINT, background: "none", border: "none", cursor: "pointer" }}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => { setVerifyingId(c.id); setRejectionReason(""); }} style={{ fontSize: 12, color: RED_TEXT, fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: 0 }}>Review</button>
                    )
                  )}
                </div>
              )}
            </div>
          ))}

          {showUpload ? (
            <div style={{ border: `1px solid ${LINE}`, borderRadius: 10, padding: "12px", marginTop: 8 }}>
              <Field label="Document type">
                <select value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })} style={{ ...inputStyle }}>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="License / Certificate number (optional)"><Input value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} /></Field>
              <Field label="Issuing body (optional)"><Input value={form.issuingBody} onChange={(e) => setForm({ ...form, issuingBody: e.target.value })} /></Field>
              <div style={{ display: "flex", gap: 8 }}>
                <Field label="Issue date" style={{ flex: 1 }}><Input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} /></Field>
                <Field label="Expiry date" style={{ flex: 1 }}><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
              </div>
              <Field label="File (PDF, JPG, PNG — max 10 MB)">
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] || null)} style={{ fontSize: 13 }} />
              </Field>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <PrimaryButton color={TEAL} onClick={upload} disabled={uploading || !file}>{uploading ? "Uploading…" : "Upload"}</PrimaryButton>
                <GhostButton color={MUTE} onClick={() => { setShowUpload(false); setFile(null); }}>Cancel</GhostButton>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowUpload(true)} style={{ width: "100%", background: "#EAF8F8", color: TEAL_TEXT, border: "none", borderRadius: 10, padding: "9px 0", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", justifyContent: "center", alignItems: "center", gap: 5, marginTop: 4 }}>
              <span style={{ fontSize: 16 }}>+</span> Upload credential
            </button>
          )}
        </>
      )}
    </div>
  );
}

function ManageUsers({ staffCol, currentUser, onClose, locations = [] }) {
  const { data: users, create, update, remove } = staffCol;
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", role: "Front Desk", customRole: "", pin: "", pin2: "", locationId: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const adminCount = users.filter((u) => isAdminTier(u.role) && u.active).length;

  const openAdd = () => { setForm({ name: "", role: "Front Desk", customRole: "", pin: "", pin2: "", locationId: locations[0]?.id || "" }); setError(""); setEditing("add"); };
  const openEdit = (u) => { setForm({ name: u.name, role: ROLE_OPTIONS.includes(u.role) ? u.role : "Other", customRole: ROLE_OPTIONS.includes(u.role) ? "" : u.role, pin: "", pin2: "", locationId: u.location_id || "" }); setError(""); setEditing(u.id); };
  const resolvedRole = () => (form.role === "Other" ? (form.customRole.trim() || "Other") : form.role);

  const save = async () => {
    if (!form.name.trim()) return;
    setBusy(true); setError("");
    try {
      if (editing === "add") {
        if (form.pin.length < 4 || form.pin !== form.pin2) { setError("PINs must match and be at least 4 digits"); setBusy(false); return; }
        await create({ name: form.name.trim(), role: resolvedRole(), pin: form.pin, locationId: form.locationId || undefined });
      } else {
        await update(editing, { name: form.name.trim(), role: resolvedRole() });
      }
      setEditing(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const [savingMatron, setSavingMatron] = useState(false);
  const setMatron = async (u, matron) => {
    if (savingMatron) return;
    const current = users.find((x) => x.is_matron && x.id !== u.id && x.location_id === u.location_id);
    if (matron && current && !window.confirm(`${current.name} is the Matron now. Make ${u.name} the Matron instead?`)) return;
    setSavingMatron(true); setError("");
    try {
      await api.put(`/api/staff/${u.id}/matron`, { matron });
      await staffCol.refresh();
      showSaved(matron ? "Matron assigned" : "Matron removed");
    } catch (e) { setError(e.message); }
    finally { setSavingMatron(false); }
  };
  const [savingResults, setSavingResults] = useState(false);
  const setResultsAccess = async (u, enabled) => {
    if (savingResults) return;
    setSavingResults(true); setError("");
    try {
      await api.put(`/api/staff/${u.id}/results-access`, { enabled });
      await staffCol.refresh();
      showSaved(enabled ? "Investigation results enabled" : "Investigation results disabled");
    } catch (e) { setError(e.message); }
    finally { setSavingResults(false); }
  };

  const toggleActive = async (u) => {
    if (u.active && !window.confirm(`Deactivate "${u.name}"'s account? They'll be signed out straight away, and any unsaved work on their screen will be lost. You can reactivate the account later.`)) return;
    try { await update(u.id, { active: !u.active }); }
    catch (e) { setError(e.message); }
  };

  const resetPin = async (u) => {
    if (form.pin.length < 4 || form.pin !== form.pin2) { setError("PINs must match and be at least 4 digits"); return; }
    try { await update(u.id, { newPin: form.pin }); setForm({ ...form, pin: "", pin2: "" }); }
    catch (e) { setError(e.message); }
  };

  const deleteAccount = async (u) => {
    if (!window.confirm(`Delete "${u.name}"'s account? They'll be removed from the staff list and won't be able to sign in again. Records of their past work are kept. You can't undo this in the app.`)) return;
    setError("");
    try { await remove(u.id); setEditing(null); showSaved("Account deleted"); }
    catch (e) { setError(e.message); }
  };

  if (editing) {
    const existing = editing !== "add" ? users.find((u) => u.id === editing) : null;
    return (
      <Sheet title={editing === "add" ? "Add staff account" : `Edit ${existing.name}`} onClose={onClose} onBack={() => setEditing(null)}>
        <ErrorBanner message={error} />
        <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Role"><RoleSelect value={form.role} customValue={form.customRole} onChange={(v) => setForm({ ...form, role: v })} onCustomChange={(v) => setForm({ ...form, customRole: v })} /></Field>
        {editing === "add" ? (
          <>
            {currentUser.role === "Super Admin" && locations.length > 1 && (
              <Field label="Branch">
                <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} style={{ ...inputStyle }}>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </Field>
            )}
            <Field label="Set PIN"><Input type="password" inputMode="numeric" maxLength={8} value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Confirm PIN"><Input type="password" inputMode="numeric" maxLength={8} value={form.pin2} onChange={(e) => setForm({ ...form, pin2: e.target.value.replace(/\D/g, "") })} /></Field>
            <PrimaryButton color={RED} onClick={save} disabled={busy || !form.name.trim() || form.pin.length < 4 || form.pin !== form.pin2}><Save size={16} /> Create account</PrimaryButton>
          </>
        ) : (
          <>
            <PrimaryButton color={RED} onClick={save} disabled={busy}><Save size={16} /> Save changes</PrimaryButton>
            {existing.role === "Nurse" && existing.active && (
              <div style={{ marginTop: 12, padding: "4px 12px", border: `1px solid ${LINE}`, borderRadius: 12, background: "#edf6f6", opacity: savingMatron ? 0.6 : 1 }}>
                <ToggleRow label="Matron" sub="Can make and edit the duty roster" on={!!existing.is_matron} onChange={(v) => setMatron(existing, v)} />
              </div>
            )}
            {existing.role === "Nurse" && existing.active && (
              <div style={{ marginTop: 8, padding: "4px 12px", border: `1px solid ${LINE}`, borderRadius: 12, background: "#edf6f6", opacity: savingResults ? 0.6 : 1 }}>
                <ToggleRow label="Generate investigation results" sub="Can create lab/investigation reports on the letterhead" on={!!existing.can_generate_results} onChange={(v) => setResultsAccess(existing, v)} />
              </div>
            )}
            {/* Repeated here: the banner at the top may be off screen from the switch. */}
            {existing.role === "Nurse" && <ErrorBanner message={error} />}
            <div style={{ fontSize: 12.5, fontWeight: 600, color: MUTE, margin: "16px 0 5px" }}>Reset their PIN</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Input type="password" inputMode="numeric" maxLength={8} placeholder="New PIN" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "") })} />
              <Input type="password" inputMode="numeric" maxLength={8} placeholder="Confirm" value={form.pin2} onChange={(e) => setForm({ ...form, pin2: e.target.value.replace(/\D/g, "") })} />
            </div>
            <GhostButton color={TEAL} onClick={() => resetPin(existing)}><RotateCcw size={14} /> Reset PIN</GhostButton>
            {!(existing.role === "Super Admin" && existing.active) && (
              <GhostButton color={RED} onClick={() => toggleActive(existing)}><Power size={14} /> {existing.active ? "Deactivate account" : "Reactivate account"}</GhostButton>
            )}
            {existing.role === "Super Admin" && existing.active && (
              <div style={{ fontSize: 11.5, color: FAINT, textAlign: "center", marginTop: 4 }}>Super Admin accounts can't be deactivated.</div>
            )}
            {isAdminTier(existing.role) && existing.role !== "Super Admin" && existing.active && adminCount <= 1 && (
              <div style={{ fontSize: 11.5, color: FAINT, textAlign: "center", marginTop: 4 }}>This is the only active Admin-tier account, so it can't be deactivated.</div>
            )}
            {currentUser.role === "Super Admin" && existing.role !== "Super Admin" && (
              <>
                <GhostButton color={RED} onClick={() => deleteAccount(existing)}><Trash2 size={14} /> Delete account</GhostButton>
                {/* Repeated here: the banner at the top is off screen by the time you reach this button. */}
                <ErrorBanner message={error} />
              </>
            )}
            <StaffCredentials staffId={existing.id} staffRole={existing.role} currentUser={currentUser} />
          </>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title="Manage staff accounts" onClose={onClose}>
      {users.map((u) => (
        <button key={u.id} onClick={() => openEdit(u)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "10px 12px", marginBottom: 9, cursor: "pointer", opacity: u.active ? 1 : 0.5 }}>
          <Avatar name={u.name} role={u.role} size={34} />
          <div style={{ textAlign: "left", flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{u.name}{u.id === currentUser.id ? " (you)" : ""}</div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}><RoleBadge role={u.role} />{u.is_matron && <MatronBadge />}{!u.active && <span style={{ fontSize: 10.5, color: FAINT, fontWeight: 600 }}>Inactive</span>}</div>
          </div>
          <ChevronRight size={16} color={FAINT} />
        </button>
      ))}
      <PrimaryButton color={TEAL} onClick={openAdd}><UserPlus size={16} /> Add staff account</PrimaryButton>
    </Sheet>
  );
}

/* ----------------------------- Manage price list (Admin) ----------------------------- */

function InvestigationRecipeEditor({ service, inventory, onMutate }) {
  const [recipes, setRecipes] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [pickId, setPickId] = useState("");
  const [pickQty, setPickQty] = useState("1");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try { setRecipes(await api.get(`/api/services/${service.id}/recipes`)); }
    catch (e) { setError(e.message); }
    finally { setLoaded(true); }
  }, [service.id]);

  useEffect(() => { refresh(); }, [refresh]);

  const addRecipe = async () => {
    if (!pickId) { setError("Choose a consumable"); return; }
    const qty = Number(pickQty);
    if (!qty || qty <= 0) { setError("Enter a valid quantity"); return; }
    try {
      await api.post(`/api/services/${service.id}/recipes`, { inventoryItemId: pickId, quantityUsed: qty });
      setPickId(""); setPickQty("1"); setError("");
      await refresh(); onMutate();
    } catch (e) { setError(e.message); }
  };

  const updateQty = async (recipe, qty) => {
    try { await api.put(`/api/recipes/${recipe.id}`, { quantityUsed: qty }); await refresh(); onMutate(); }
    catch (e) { setError(e.message); }
  };

  const removeRecipe = async (recipe) => {
    try { await api.del(`/api/recipes/${recipe.id}`); await refresh(); onMutate(); }
    catch (e) { setError(e.message); }
  };

  const usedItemIds = recipes.map((r) => r.inventory_item_id);
  const availableItems = inventory.filter((i) => !usedItemIds.includes(i.id));

  return (
    <Field label="Consumables used (deducted from stock per investigation run)">
      {loaded && recipes.length === 0 && <div style={{ fontSize: 12, color: FAINT, marginBottom: 8 }}>No consumables linked yet — this investigation won't deduct any stock.</div>}
      {recipes.map((r) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: `1px solid #ebf4f4` }}>
          <div style={{ flex: 1, fontSize: 13 }}>{r.inventory_item_name}</div>
          <RecipeQty key={`${r.id}:${r.quantity_used}`} initial={r.quantity_used} onSave={(v) => updateQty(r, v)} />
          <span style={{ fontSize: 12, color: FAINT }}>{r.inventory_item_unit}</span>
          <TapButton onClick={() => removeRecipe(r)} style={{ background: "none", border: "none", cursor: "pointer" }}><Trash2 size={14} color="#d3e4e4" /></TapButton>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <select value={pickId} onChange={(e) => { setPickId(e.target.value); setError(""); }} style={{ ...inputStyle, flex: 2 }}>
          <option value="">Add consumable...</option>
          {availableItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <Input type="number" min="0" step="any" value={pickQty} onChange={(e) => setPickQty(e.target.value)} style={{ flex: 1 }} />
      </div>
      <TapButton onClick={addRecipe} style={{ marginTop: 8, width: "100%", background: "#EAF8F8", color: TEAL_TEXT, border: "none", borderRadius: 10, padding: "9px 0", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", justifyContent: "center", gap: 5 }}><Plus size={14} /> Add consumable</TapButton>
      {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginTop: 6 }}>{error}</div>}
    </Field>
  );
}

function ManageServices({ servicesCol, inventoryCol, onClose }) {
  const { data: services, create, update, remove } = servicesCol;
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", category: "Consultation", price: "", is_outsourced: false, external_cost: "" });
  const [error, setError] = useState("");

  const openAdd = () => { setForm({ name: "", category: "Consultation", price: "", is_outsourced: false, external_cost: "" }); setError(""); setEditing("add"); };
  const openEdit = (s) => { setForm({ ...s, external_cost: s.external_cost ?? "" }); setError(""); setEditing(s.id); };

  const isInvestigation = form.category === "Investigation";

  const save = async () => {
    if (!form.name.trim() || form.price === "") return;
    const payload = { name: form.name.trim(), category: form.category, price: form.price };
    if (isInvestigation) {
      payload.isOutsourced = !!form.is_outsourced;
      payload.externalCost = form.is_outsourced ? (form.external_cost === "" ? null : form.external_cost) : null;
    }
    try {
      if (editing === "add") await create(payload);
      else await update(editing, payload);
      setEditing(null);
    } catch (e) { setError(e.message); }
  };
  const toggleActive = async (s) => { try { await update(s.id, { active: !s.active }); } catch (e) { setError(e.message); } };
  const removeIt = async (s) => { try { await remove(s.id); setEditing(null); } catch (e) { setError(e.message); } };

  if (editing) {
    const existing = editing !== "add" ? services.find((s) => s.id === editing) : null;
    return (
      <Sheet title={editing === "add" ? "Add price list item" : "Edit price"} onClose={onClose} onBack={() => setEditing(null)}>
        <ErrorBanner message={error} />
        <Field label="Service / fee name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. General Consultation" /></Field>
        <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={SERVICE_CATEGORIES} /></Field>
        <Field label="Price (₦)"><Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="0" /></Field>

        {isInvestigation && (
          <>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: INK, marginBottom: 10, cursor: "pointer" }}>
              <input type="checkbox" checked={!!form.is_outsourced} onChange={(e) => setForm({ ...form, is_outsourced: e.target.checked })} /> Outsourced to an external lab
            </label>
            {form.is_outsourced ? (
              <Field label="External cost (₦, what the clinic pays the lab — not billed to the patient)">
                <Input type="number" value={form.external_cost} onChange={(e) => setForm({ ...form, external_cost: e.target.value })} placeholder="0" />
              </Field>
            ) : existing ? (
              <InvestigationRecipeEditor service={existing} inventory={inventoryCol.data} onMutate={() => {}} />
            ) : (
              <div style={{ fontSize: 12, color: FAINT, marginBottom: 10 }}>Save this investigation first, then reopen it here to link the consumables it uses.</div>
            )}
          </>
        )}

        <PrimaryButton color={RED} onClick={save}><Save size={16} /> Save</PrimaryButton>
        {existing && (
          <>
            <GhostButton color={TEAL} onClick={() => toggleActive(existing)}><Power size={14} /> {existing.active ? "Deactivate" : "Reactivate"}</GhostButton>
            <GhostButton color={RED} onClick={() => removeIt(existing)}><Trash2 size={14} /> Remove</GhostButton>
          </>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title="Price list" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Set standard fees for consultations, folder opening, procedures and investigations.</div>
      {SERVICE_CATEGORIES.map((cat) => {
        const items = services.filter((s) => s.category === cat);
        if (items.length === 0) return null;
        return (
          <div key={cat} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: TEAL_TEXT, marginBottom: 6 }}>{cat}</div>
            {items.map((s) => (
              <button key={s.id} onClick={() => openEdit(s)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "10px 12px", marginBottom: 7, cursor: "pointer", opacity: s.active ? 1 : 0.5 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{s.name}{!s.active ? " (inactive)" : ""}</span>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: RED_TEXT }}>{fmtNaira(s.price)}</span>
              </button>
            ))}
          </div>
        );
      })}
      {services.length === 0 && <EmptyState col={servicesCol} icon={<Tag size={36} />} text="No price list items yet" />}
      <PrimaryButton color={TEAL} onClick={openAdd}><Plus size={16} /> Add price list item</PrimaryButton>
    </Sheet>
  );
}

/* ----------------------------- Settings ----------------------------- */

// Convert an uploaded signature image to a base64 PNG with its white background removed.
function signaturePngFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const s = Math.min(1, 500 / img.width);
      const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, w, h);
      try {
        const d = ctx.getImageData(0, 0, w, h), a = d.data;
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] > 230 && a[i + 1] > 230 && a[i + 2] > 230) a[i + 3] = 0; // near-white → transparent
        }
        ctx.putImageData(d, 0, 0);
      } catch (e) { /* leave as-is */ }
      resolve(c.toDataURL("image/png").replace(/^data:image\/png;base64,/, ""));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Couldn't open that image. Try a screenshot or JPEG/PNG.")); };
    img.src = url;
  });
}

// Admin / Lab Scientist screen to set the lab-report signatory name, title and signature image.
function ReportSignature({ onClose }) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [sigB64, setSigB64] = useState(null);
  const [sigChanged, setSigChanged] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/api/report-signature")
      .then((d) => { setName(d.name || ""); setTitle(d.title || ""); setSigB64(d.signaturePng || null); })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, []);
  const onPick = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    setError("");
    try { setSigB64(await signaturePngFromFile(f)); setSigChanged(true); }
    catch (err) { setError(err.message); }
  };
  const save = async () => {
    if (!name.trim()) { setError("A signatory name is required."); return; }
    setBusy(true); setError("");
    try {
      const body = { name, title };
      if (sigChanged) body.signaturePng = sigB64; // base64, or null to clear
      await api.put("/api/report-signature", body);
      showSaved("Report signatory saved");
      onClose();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Sheet title="Report signatory" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 12 }}>The name, title and signature printed at the foot of every investigation report. Change these if you switch to a different external lab.</div>
      <ErrorBanner message={error} />
      <Field label="Signatory name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Oluwaseun Adepoju" /></Field>
      <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Medical Laboratory Scientist" /></Field>
      <Field label="Signature">
        {sigB64 ? (
          <div style={{ border: `1px solid ${LINE}`, borderRadius: 12, padding: 10, background: "#edf6f6", textAlign: "center" }}>
            <img src={`data:image/png;base64,${sigB64}`} alt="Signature" style={{ maxWidth: "100%", maxHeight: 90 }} />
            <div style={{ marginTop: 8 }}><GhostButton color={RED} onClick={() => { setSigB64(null); setSigChanged(true); }}><X size={14} /> Remove signature</GhostButton></div>
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: FAINT }}>No signature image — the report shows the name and title only.</div>
        )}
        <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#EAF8F8", color: TEAL_TEXT, border: `1px dashed ${TEAL}`, borderRadius: 12, padding: 11, marginTop: 8, cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
          <Plus size={15} /> {sigB64 ? "Replace signature" : "Upload signature"}
          <input type="file" accept="image/*" onChange={onPick} style={{ display: "none" }} />
        </label>
        <div style={{ fontSize: 11, color: FAINT, marginTop: 6 }}>A photo or scan on white paper works — the white background is removed automatically.</div>
      </Field>
      <PrimaryButton color={RED} onClick={save} disabled={busy || !loaded}><Save size={16} /> {busy ? "Saving…" : "Save"}</PrimaryButton>
    </Sheet>
  );
}

function SettingsSheet({ onClose, currentUser, staffCol, rosterCol, locations, onLocationsRefresh, servicesCol, inventoryCol, auditCol, onWipe, onLogout }) {
  const [view, setView] = useState("main");
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPin2, setNewPin2] = useState("");
  const [pinError, setPinError] = useState("");
  const [wipeConfirm, setWipeConfirm] = useState("");
  const [wipePin, setWipePin] = useState("");
  const [wipeError, setWipeError] = useState("");
  const [wiping, setWiping] = useState(false);
  const [deviceCode, setShownCode] = useState("");
  const [deviceNote, setDeviceNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const [branchForm, setBranchForm] = useState({ name: "", address: "" });
  const [branchError, setBranchError] = useState("");
  const [branchBusy, setBranchBusy] = useState(false);
  const [geoEdit, setGeoEdit] = useState(null); // location id being edited
  const [geoForm, setGeoForm] = useState({ lat: "", lng: "", radius_meters: "300", shift_start_time: "08:00" });
  const [geoError, setGeoError] = useState("");
  const [geoBusy, setGeoBusy] = useState(false);
  const [a11y, setA11yState] = useState(() => getA11y());

  const isAdmin = isAdminTier(currentUser.role);

  const toggleA11y = (key) => {
    const next = { ...a11y, [key]: !a11y[key] };
    setA11yState(next);
    setA11y(next);
    applyA11y(next);
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await api.get("/api/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `clinigram-facility-data-${todayISO()}.json`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) { window.alert(`The export failed: ${e.message}`); }
    finally { setExporting(false); }
  };

  const registerDevice = async (forThisDevice) => {
    setDeviceNote(""); setShownCode("");
    try {
      const { token } = await api.post("/api/devices/register", {});
      if (forThisDevice) { setDeviceCode(token); setDeviceNote("This device is registered."); }
      else setShownCode(token);
    } catch (e) { setDeviceNote(e.message); }
  };

  const erase = async () => {
    setWiping(true); setWipeError("");
    try { await onWipe(wipePin); window.alert("All records were erased."); onClose(); }
    catch (e) { setWipeError(e.message); setWiping(false); }
  };

  const changeMyPin = async () => {
    if (newPin.length < 4) { setPinError("New PIN must be at least 4 digits"); return; }
    if (newPin !== newPin2) { setPinError("New PINs don't match"); return; }
    try {
      const r = await api.put("/api/auth/my-pin", { oldPin, newPin });
      if (r?.token) setToken(r.token); // the new PIN ends other sign-ins; this one carries on
      setView("main"); setOldPin(""); setNewPin(""); setNewPin2(""); setPinError("");
    } catch (e) { setPinError(e.message); }
  };

  if (view === "manageUsers") return <ManageUsers staffCol={staffCol} currentUser={currentUser} onClose={onClose} locations={locations} />;
  if (view === "manageServices") return <ManageServices servicesCol={servicesCol} inventoryCol={inventoryCol} onClose={onClose} />;
  if (view === "manageRoster" && canEditRoster(currentUser)) return <ManageRoster rosterCol={rosterCol} staffCol={staffCol} currentUser={currentUser} onClose={onClose} />;
  if (view === "reportSignature" && (isAdminTier(currentUser.role) || currentUser.role === "Lab Scientist")) return <ReportSignature onClose={onClose} />;

  if (view === "manageBranches") {
    const addBranch = async () => {
      if (!branchForm.name.trim()) { setBranchError("Branch name is required."); return; }
      setBranchBusy(true); setBranchError("");
      try {
        await api.post("/api/locations", { name: branchForm.name.trim(), address: branchForm.address.trim() || undefined });
        setBranchForm({ name: "", address: "" });
        if (onLocationsRefresh) onLocationsRefresh();
      } catch (e) { setBranchError(e.message); }
      finally { setBranchBusy(false); }
    };
    const saveGeo = async () => {
      setGeoBusy(true); setGeoError("");
      try {
        await api.put(`/api/locations/${geoEdit}`, {
          lat: geoForm.lat ? Number(geoForm.lat) : null,
          lng: geoForm.lng ? Number(geoForm.lng) : null,
          radius_meters: Number(geoForm.radius_meters) || 300,
          shift_start_time: geoForm.shift_start_time || "08:00",
        });
        setGeoEdit(null);
        if (onLocationsRefresh) onLocationsRefresh();
      } catch (e) { setGeoError(e.message); }
      finally { setGeoBusy(false); }
    };
    const useMyLocation = () => {
      if (!navigator.geolocation) { setGeoError("Geolocation not supported."); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => setGeoForm((f) => ({ ...f, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) })),
        () => setGeoError("Could not get location. Check browser permissions.")
      );
    };
    return (
      <Sheet title="Manage branches" onClose={onClose} onBack={() => { setGeoEdit(null); setView("main"); }}>
        <div style={{ marginBottom: 16 }}>
          {locations.map((loc) => (
            <div key={loc.id} style={{ border: `1px solid ${LINE}`, borderRadius: 12, marginBottom: 9, overflow: "hidden" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px" }}>
                <div style={{ width: 32, height: 32, borderRadius: 9, background: "#EAF8F8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <LayoutDashboard size={16} color={TEAL} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{loc.name}</div>
                  {loc.address && <div style={{ fontSize: 12, color: MUTE, marginTop: 2 }}>{loc.address}</div>}
                  <div style={{ fontSize: 11.5, color: loc.lat ? TEAL_TEXT : FAINT, marginTop: 3 }}>
                    {loc.lat ? `Geofence: ${Number(loc.lat).toFixed(4)}, ${Number(loc.lng).toFixed(4)} · ${loc.radius_meters || 300}m · Shift ${(loc.shift_start_time || "08:00").slice(0,5)}` : "No geofence set"}
                  </div>
                </div>
                <button onClick={() => { setGeoEdit(loc.id); setGeoError(""); setGeoForm({ lat: loc.lat || "", lng: loc.lng || "", radius_meters: loc.radius_meters || "300", shift_start_time: (loc.shift_start_time || "08:00").slice(0,5) }); }}
                  style={{ background: "none", border: `1px solid ${LINE}`, borderRadius: 8, padding: "4px 10px", fontSize: 12, color: TEAL_TEXT, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
                  Configure
                </button>
              </div>
              {geoEdit === loc.id && (
                <div style={{ padding: "10px 12px 12px", borderTop: `1px solid ${LINE}`, background: "#ebf4f4" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: INK, marginBottom: 8 }}>Geofence & shift time</div>
                  <ErrorBanner message={geoError} />
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <Field label="Latitude" style={{ flex: 1 }}><Input value={geoForm.lat} onChange={(e) => setGeoForm((f) => ({ ...f, lat: e.target.value }))} placeholder="e.g. 8.4966" /></Field>
                    <Field label="Longitude" style={{ flex: 1 }}><Input value={geoForm.lng} onChange={(e) => setGeoForm((f) => ({ ...f, lng: e.target.value }))} placeholder="e.g. 4.5421" /></Field>
                  </div>
                  <button onClick={useMyLocation} style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 700, background: "none", border: `1px solid ${TEAL}`, borderRadius: 8, padding: "5px 10px", cursor: "pointer", marginBottom: 8 }}>
                    Use my current location
                  </button>
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <Field label="Radius (m)" style={{ flex: 1 }}><Input type="number" value={geoForm.radius_meters} onChange={(e) => setGeoForm((f) => ({ ...f, radius_meters: e.target.value }))} /></Field>
                    <Field label="Shift start" style={{ flex: 1 }}><Input type="time" value={geoForm.shift_start_time} onChange={(e) => setGeoForm((f) => ({ ...f, shift_start_time: e.target.value }))} /></Field>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <PrimaryButton color={TEAL} onClick={saveGeo} disabled={geoBusy} style={{ flex: 1 }}><Save size={14} /> {geoBusy ? "Saving..." : "Save"}</PrimaryButton>
                    <button onClick={() => setGeoEdit(null)} style={{ flex: 1, background: "none", border: `1px solid ${LINE}`, borderRadius: 10, padding: "10px", cursor: "pointer", fontWeight: 600, fontSize: 13 }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: INK, marginBottom: 10 }}>Add new branch</div>
        <ErrorBanner message={branchError} />
        <Field label="Branch name"><Input value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} placeholder="e.g. Abuja" /></Field>
        <Field label="Address (optional)"><Input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} placeholder="Street address" /></Field>
        <PrimaryButton color={TEAL} onClick={addBranch} disabled={branchBusy || !branchForm.name.trim()}><Plus size={15} /> {branchBusy ? "Creating..." : "Create branch"}</PrimaryButton>
      </Sheet>
    );
  }

  if (view === "pin") {
    return (
      <Sheet title="Change my PIN" onClose={onClose} onBack={() => setView("main")}>
        <Field label="Current PIN"><Input type="password" inputMode="numeric" value={oldPin} onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="New PIN"><Input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Confirm new PIN"><Input type="password" inputMode="numeric" value={newPin2} onChange={(e) => setNewPin2(e.target.value.replace(/\D/g, ""))} /></Field>
        {pinError && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{pinError}</div>}
        <PrimaryButton onClick={changeMyPin} color={RED}><KeyRound size={15} /> Update PIN</PrimaryButton>
      </Sheet>
    );
  }

  if (view === "audit") {
    return (
      <Sheet title="Audit log" onClose={onClose} onBack={() => setView("main")}>
        <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Every action below is attributed to the staff account that performed it, recorded automatically by the server.</div>
        <AuditList auditCol={auditCol} />
      </Sheet>
    );
  }

  if (view === "howto") {
    return (
      <Sheet title="How to use CFM" onClose={onClose} onBack={() => setView("main")}>
        <HowToUse />
      </Sheet>
    );
  }

  if (view === "privacy") {
    return (
      <Sheet title="Privacy & NDPA notice" onClose={onClose} onBack={() => setView("main")}>
        <div style={{ fontSize: 13.5, color: INK, lineHeight: 1.6 }}>
          <p><b>What we collect.</b> Patients: name, hospital number, phone, gender, age, family links and allergies; consultation notes, vital signs, investigation results and medical documents; visits, medicines and services received, and payments. Staff: account details, duty roster, attendance with location at sign-in and sign-out, and employment documents.</p>
          <p><b>Lawful basis.</b> Performance of healthcare services and Clinigram's legitimate operational interest, in line with the Nigeria Data Protection Act (NDPA) 2023.</p>
          <p><b>Who can access it.</b> Staff with an account created by an Admin, over an encrypted connection, limited by role. Clinical notes are restricted to clinical roles. Staff names appear on the sign-in screen and the duty roster. PINs are stored as one-way hashes, never in plain text.</p>
          <p><b>Retention.</b> Records are kept for as long as needed for care continuity and statutory requirements, and patient folders can be removed by an Admin.</p>
          <p><b>Accountability.</b> Every action is logged server-side with the staff member's name, role and a timestamp.</p>
          <p style={{ color: MUTE, fontSize: 12 }}>This in-app notice covers technical safeguards only. Clinigram should also maintain organisational policies (staff training, a designated data protection contact, and incident response steps) to be fully NDPA compliant.</p>
        </div>
      </Sheet>
    );
  }

  if (view === "wipe") {
    return (
      <Sheet title="Erase all data" onClose={onClose} onBack={() => setView("main")}>
        <div style={{ fontSize: 13.5, color: INK, marginBottom: 12, lineHeight: 1.5 }}>
          This permanently deletes all inventory, finance, patient, dispensation, restock, reconciliation and visit (including payments) records for <b>every branch</b>. Staff accounts and the price list are kept. This cannot be undone. Export the data first. Then type <b>DELETE</b> and your PIN.
        </div>
        <ErrorBanner message="At present the server refuses this, because clinical records are linked to patients and visits. Nothing will be erased." />
        <ErrorBanner message={wipeError} />
        <Field label="Type DELETE"><Input value={wipeConfirm} onChange={(e) => setWipeConfirm(e.target.value)} placeholder="DELETE" /></Field>
        <Field label="Your PIN"><Input type="password" inputMode="numeric" value={wipePin} onChange={(e) => setWipePin(e.target.value.replace(/\D/g, ""))} /></Field>
        <PrimaryButton color={RED} disabled={wipeConfirm !== "DELETE" || !wipePin || wiping} onClick={erase}><Eraser size={15} /> {wiping ? "Erasing..." : "Erase everything"}</PrimaryButton>
      </Sheet>
    );
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <Card style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <Avatar name={currentUser.name} role={currentUser.role} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>{currentUser.name}</div>
          <RoleBadge role={currentUser.role} />
        </div>
      </Card>
      <SettingsRow icon={<FileText size={16} color={TEAL} />} label="How to use CFM" onClick={() => setView("howto")} />
      <SettingsRow icon={<KeyRound size={16} color={RED} />} label="Change my PIN" onClick={() => setView("pin")} />
      {isAdmin && <SettingsRow icon={<UserCog size={16} color={TEAL} />} label="Manage staff accounts" onClick={() => setView("manageUsers")} />}
      {isAdmin && <SettingsRow icon={<Tag size={16} color={TEAL} />} label="Manage price list" onClick={() => setView("manageServices")} />}
      {(isAdmin || currentUser.role === "Lab Scientist") && <SettingsRow icon={<FileText size={16} color={TEAL} />} label="Report signatory" onClick={() => setView("reportSignature")} />}
      {canEditRoster(currentUser) && <SettingsRow icon={<CalendarDays size={16} color={TEAL} />} label="Manage duty roster" onClick={() => setView("manageRoster")} />}
      {currentUser.role === "Super Admin" && <SettingsRow icon={<LayoutDashboard size={16} color={TEAL} />} label="Manage branches" onClick={() => setView("manageBranches")} />}
      <SettingsRow icon={<ShieldCheck size={16} color={TEAL} />} label="Privacy & NDPA notice" onClick={() => setView("privacy")} />
      {isAdmin && <SettingsRow icon={<ScrollText size={16} color={RED} />} label="Audit log" onClick={() => setView("audit")} />}
      {isAdmin && <SettingsRow icon={<Download size={16} color={TEAL} />} label={exporting ? "Exporting..." : "Export all data (.json)"} onClick={exportData} />}
      {isAdmin && <SettingsRow icon={<ShieldCheck size={16} color={TEAL} />} label={getDeviceCode() ? "Register this device again" : "Register this device"} onClick={() => registerDevice(true)} />}
      {isAdmin && <SettingsRow icon={<KeyRound size={16} color={TEAL} />} label="Code for another device" onClick={() => registerDevice(false)} />}
      {deviceNote && <div role="status" style={{ fontSize: 12.5, color: MUTE, margin: "6px 0" }}>{deviceNote}</div>}
      {deviceCode && <Field label="Copy this code to the other device. Anyone with it can register a device, so send it privately."><TextArea readOnly value={deviceCode} onFocus={(e) => e.target.select()} /></Field>}
      {currentUser.role === "Super Admin" && <SettingsRow icon={<Eraser size={16} color={RED} />} label="Erase all data" onClick={() => setView("wipe")} danger />}
      <div style={{ margin: "14px 0 4px", fontSize: 11, fontWeight: 700, color: MUTE, letterSpacing: "0.06em", textTransform: "uppercase" }}>Accessibility</div>
      <SettingsRow icon={<Type size={16} color={TEAL} />} label="Smaller text" right={
        <div onClick={() => toggleA11y("smallText")} style={{ width: 40, height: 22, borderRadius: 11, background: a11y.smallText ? TEAL : "#d1d5db", display: "flex", alignItems: "center", padding: "0 2px", cursor: "pointer", transition: "background 0.2s" }}>
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", transform: a11y.smallText ? "translateX(18px)" : "translateX(0)", transition: "transform 0.2s" }} />
        </div>
      } onClick={() => toggleA11y("smallText")} />
      <SettingsRow icon={<Contrast size={16} color={TEAL} />} label="High contrast" right={
        <div onClick={() => toggleA11y("highContrast")} style={{ width: 40, height: 22, borderRadius: 11, background: a11y.highContrast ? TEAL : "#d1d5db", display: "flex", alignItems: "center", padding: "0 2px", cursor: "pointer", transition: "background 0.2s" }}>
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", transform: a11y.highContrast ? "translateX(18px)" : "translateX(0)", transition: "transform 0.2s" }} />
        </div>
      } onClick={() => toggleA11y("highContrast")} />
      <SettingsRow icon={<LogOut size={16} color={MUTE} />} label="Switch user / sign out" onClick={onLogout} />
      <div style={{ fontSize: 11, color: FAINT, marginTop: 14, textAlign: "center" }}>Connected to your facility's online server.</div>
    </Sheet>
  );
}

function AuditList({ auditCol }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const found = auditCol.data.filter((e) => !q || `${e.action} ${e.by_name || ""} ${e.by_role || ""} ${fmtDateTime(e.at)}`.toLowerCase().includes(q));
  const [shown, moreButton] = useMore(found, q, 60);
  return (
    <>
      <SearchBar value={query} onChange={setQuery} placeholder="Search action, staff name or date..." />
      {found.length === 0 ? (
        <EmptyState col={auditCol} icon={<ScrollText size={36} />} text={q ? "No matching entry" : "No activity logged yet"} />
      ) : (
        shown.map((e, i) => (
          <div key={e.id || i} style={{ padding: "8px 0", borderTop: "1px solid #ebf4f4" }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{e.action}</div>
            <div style={{ fontSize: 11, color: FAINT }}>{e.by_name || "Unknown"}{e.by_role ? ` (${e.by_role})` : ""} · {fmtDateTime(e.at)}</div>
          </div>
        ))
      )}
      {moreButton}
    </>
  );
}

function RecipeQty({ initial, onSave }) {
  const [value, setValue] = useState(initial);
  const commit = () => {
    if (Number(value) > 0 && Number(value) !== Number(initial)) onSave(value);
    else setValue(initial);
  };
  return (
    <Input type="number" min="0" step="any" value={value} style={{ width: 70 }}
      onChange={(e) => setValue(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  );
}

function SettingsRow({ icon, label, onClick, danger, right }) {
  return (
    <TapButton onClick={onClick} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "13px 14px", marginBottom: 9, cursor: "pointer" }}>
      <div style={{ width: 30, height: 30, borderRadius: 9, background: "#ebf4f4", display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div>
      <span style={{ fontSize: 14, fontWeight: 600, color: danger ? RED_TEXT : INK, flex: 1, textAlign: "left" }}>{label}</span>
      {right || <ChevronRight size={16} color={FAINT} />}
    </TapButton>
  );
}

/* ----------------------------- Attendance card ----------------------------- */

function AttendanceCard({ currentUser, roster = [] }) {
  const [rows, setRows] = useState([]);
  const today = todayISO();

  useEffect(() => {
    const load = () => api.get("/api/attendance/today").then(setRows).catch(() => {});
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => clearInterval(timer);
  }, []);

  const fmtTime = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  };

  if (rows.length === 0) return null;
  return (
    <Card style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <CalendarClock size={15} color={TEAL} />
        <div style={{ fontWeight: 700, fontSize: 13.5, color: INK }}>Staff on duty today</div>
        <div style={{ marginLeft: "auto", fontSize: 11.5, color: FAINT }}>{rows.filter((r) => !r.logout_at).length} still in</div>
      </div>
      {rows.map((r) => {
        // Lateness against the person's own rostered start; fall back to the branch default (is_late) if not rostered today.
        // Last night's shift is listed too; today's roster says nothing about it.
        const lastNight = new Date(r.login_at).toDateString() !== new Date().toDateString();
        const duty = lastNight ? null : roster.find((x) => x.staff_id === r.staff_id && onDate(x, today) && x.start_time);
        const late = duty ? minsLate(r.login_at, duty.start_time) > 0 : r.is_late;
        return (
          <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: `1px solid ${LINE}` }}>
            <Avatar name={r.staff_name} role={r.staff_role} size={30} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {r.staff_name}
                {late && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: RED_TEXT, background: "#FEECEC", borderRadius: 5, padding: "1px 6px" }}>LATE</span>}
                {!r.logout_at && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: TEAL_TEXT, background: "#E7F5F5", borderRadius: 5, padding: "1px 6px" }}>IN</span>}
              </div>
              <div style={{ fontSize: 11.5, color: FAINT }}>
                {r.staff_role}{r.location_name ? ` · ${r.location_name}` : ""}{duty ? ` · ${fmtDutyTime(duty.start_time)}–${fmtDutyTime(duty.end_time)}` : ""} · In {lastNight ? "yesterday " : ""}{fmtTime(r.login_at)}
                {r.logout_at ? ` · Out ${fmtTime(r.logout_at)}` : ""}
              </div>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

/* ----------------------------- Dashboard ----------------------------- */

// "Dr Ada Obi" is greeted as "Dr Ada", not "Dr".
function greetingName(name) {
  const [first, second] = String(name || "").trim().split(/\s+/);
  return second && /^(dr|mr|mrs|ms|miss|nurse|pharm|prof|chief|alhaji|alhaja|pastor|matron)\.?$/i.test(first) ? `${first} ${second}` : first;
}
const canWriteMedicalDocs = (user) => user.role === "Doctor" || user.role === "Super Admin";

function Dashboard({ inventoryCol, servicesCol, visitsCol, patientsCol, transactionsCol, staffCol, rosterCol, locations = [], summary, setTab, onSettings, currentUser, onMutate, showWaitingButton, waitingCount }) {
  const [showLabReport, setShowLabReport] = useState(false);
  const [showMedicalReport, setShowMedicalReport] = useState(false);
  const [showPriceList, setShowPriceList] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [editRoster, setEditRoster] = useState(false);
  const lowStock = summary?.lowStockItems || [];
  const expiring = summary?.expiringItems || [];
  const outstandingVisits = (visitsCol?.data || []).filter((v) => Number(v.outstanding_balance) > 0).sort((a, b) => Number(b.outstanding_balance) - Number(a.outstanding_balance));
  const [activeVisitId, setActiveVisitId] = useState(null);

  return (
    <div style={{ padding: "0 16px calc(128px + env(safe-area-inset-bottom, 0px))" }}>
      {showLabReport && <LabReportSheet onClose={() => setShowLabReport(false)} />}
      {showMedicalReport && <MedicalReportSheet onClose={() => setShowMedicalReport(false)} />}
      {showPriceList && <PriceListViewSheet services={servicesCol?.data || []} onClose={() => setShowPriceList(false)} />}
      {showRoster && !editRoster && <StaffRosterViewSheet rosterCol={rosterCol} onClose={() => setShowRoster(false)} onEdit={canEditRoster(currentUser) ? () => setEditRoster(true) : undefined} />}
      {editRoster && canEditRoster(currentUser) && <ManageRoster rosterCol={rosterCol} staffCol={staffCol} currentUser={currentUser} onClose={() => { setEditRoster(false); setShowRoster(false); }} />}
      <TopBar title={`Good day, ${greetingName(currentUser.name)}`} subtitle={`${currentUser.role} \u00b7 ${summary ? summary.label : ""}`} onSettings={onSettings} />

      <div style={{ display: "flex", gap: 10, marginTop: 8, marginBottom: 14 }}>
        <Stat icon={<Users size={15} color={RED} />} color={RED} label="New patients" value={summary?.newPatients ?? "\u2014"} sub="this week" />
        <Stat icon={<Package size={15} color={TEAL} />} color={TEAL} label="Low stock" value={lowStock.length} sub="items need reorder" />
      </div>

      <AttendanceCard currentUser={currentUser} roster={rosterCol?.data || []} />

      <div style={{ fontSize: 14, fontWeight: 700, color: RED_TEXT, marginBottom: 8 }}>Quick actions</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {canGenerateResults(currentUser) && <QuickAction icon={<FileText size={18} />} label="Lab report" onClick={() => { haptic(); setShowLabReport(true); }} tone="red" />}
        {canWriteMedicalDocs(currentUser) && <QuickAction icon={<ScrollText size={18} />} label="Medical report" onClick={() => { haptic(); setShowMedicalReport(true); }} tone="teal" />}
      </div>
      {showWaitingButton && (
        <button className="neu-press" onClick={() => { haptic(); setTab("waiting"); }} style={{ width: "100%", marginTop: 10, background: SURFACE, border: "none", borderRadius: 999, padding: "10px 14px 10px 10px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", boxShadow: SHADOW_SOFT, fontFamily: "inherit" }}>
          <span style={{ width: 34, height: 34, borderRadius: 999, background: `${TEAL}1a`, color: TEAL_TEXT, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Armchair size={17} /></span>
          <span style={{ fontSize: 13, fontWeight: 600, color: INK }}>Waiting room</span>
          {waitingCount > 0 && <span style={{ fontSize: 11.5, fontWeight: 700, background: RED, color: WHITE, borderRadius: 999, padding: "2px 9px", marginLeft: "auto" }}>{waitingCount} waiting</span>}
          <ChevronRight size={17} color={FAINT} style={{ marginLeft: waitingCount > 0 ? 0 : "auto" }} />
        </button>
      )}
      {/* Small view-only tiles — grid sized for up to five across */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, marginTop: 10, marginBottom: 14 }}>
        <QuickAction small icon={<Tag size={16} />} label="Price list" onClick={() => { haptic(); setShowPriceList(true); }} tone="ink" />
        <QuickAction small icon={<Users size={16} />} label="Staff roster" onClick={() => { haptic(); setShowRoster(true); }} tone="ink" />
      </div>

      {activeVisitId && (
        <VisitDetailSheet
          visitId={activeVisitId}
          inventory={inventoryCol.data}
          services={servicesCol.data}
          patients={patientsCol.data}
          onClose={() => { setActiveVisitId(null); visitsCol.refresh(); }}
          onMutate={() => { visitsCol.refresh(); inventoryCol.refresh(); onMutate(); }}
          currentUser={currentUser}
        />
      )}

    </div>
  );
}

function WaitingScreen({ waiting, inventoryCol, servicesCol, visitsCol, patientsCol, currentUser, onMutate }) {
  const [open, setOpen] = useState(null); // { id, start }
  const close = () => { setOpen(null); visitsCol.refresh(); waiting.reload(); };
  return (
    <div style={{ padding: "0 16px calc(128px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Waiting room" subtitle="Today's patients awaiting consultation" />
      <div style={{ marginTop: 12 }}>
        <WaitingRoom user={currentUser} rows={waiting.rows} error={waiting.error} onOpen={(id, start) => setOpen({ id, start })} />
      </div>
      {open?.start && (
        <WaitingConsult
          visitId={open.id}
          user={currentUser}
          inventory={inventoryCol.data}
          onClose={close}
          onMutate={() => { visitsCol.refresh(); inventoryCol.refresh(); onMutate(); }}
        />
      )}
      {open && !open.start && (
        <VisitDetailSheet
          visitId={open.id}
          inventory={inventoryCol.data}
          services={servicesCol.data}
          patients={patientsCol.data}
          onClose={close}
          onMutate={() => { visitsCol.refresh(); inventoryCol.refresh(); waiting.reload(); onMutate(); }}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

function QuickAction({ icon, label, onClick, tone = "teal", small = false }) {
  const chipColors = {
    teal: { bg: `${TEAL}1a`, color: TEAL_TEXT },
    red: { bg: `${RED}18`, color: RED_TEXT },
    ink: { bg: `${INK}12`, color: INK },
  };
  const chip = chipColors[tone] || chipColors.teal;
  if (small) {
    // Compact vertical tile — sized so up to five sit across one row.
    return (
      <button className="neu-press" onClick={onClick} style={{ background: SURFACE, border: "none", borderRadius: 14, padding: "10px 4px", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, cursor: "pointer", boxShadow: SHADOW_SOFT, fontFamily: "inherit" }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: chip.bg, color: chip.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: INK, lineHeight: 1.15, textAlign: "center" }}>{label}</span>
      </button>
    );
  }
  return (
    <button className="neu-press" onClick={onClick} style={{ background: SURFACE, border: "none", borderRadius: 16, padding: "14px 12px", display: "flex", alignItems: "center", gap: 11, cursor: "pointer", textAlign: "left", boxShadow: SHADOW_SOFT, fontFamily: "inherit" }}>
      <div style={{ width: 36, height: 36, borderRadius: 11, background: chip.bg, color: chip.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
      <span style={{ fontSize: 13, fontWeight: 600, color: INK, lineHeight: 1.3 }}>{label}</span>
    </button>
  );
}

/* ----------------------------- View-only reference sheets (Price list, Staff roster) ----------------------------- */

// Read-only price list — active services grouped by category. Admins edit prices
// via Settings → Manage price list; this is the at-a-glance view for all staff.
function PriceListViewSheet({ services = [], onClose }) {
  const active = services.filter((s) => s.active);
  const [open, setOpen] = useState({}); // sections collapsed by default
  const toggle = (c) => setOpen((o) => ({ ...o, [c]: !o[c] }));
  return (
    <Sheet title="Price list" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Standard fees. Tap a section to see its items. View only — admins set prices in Settings.</div>
      {SERVICE_CATEGORIES.map((cat) => {
        const items = active.filter((s) => s.category === cat);
        if (items.length === 0) return null;
        const isOpen = !!open[cat];
        return (
          <div key={cat} style={{ marginBottom: 8 }}>
            <button onClick={() => toggle(cat)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "11px 12px", cursor: "pointer", fontFamily: "inherit" }}>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: TEAL_TEXT }}>{cat} <span style={{ color: FAINT, fontWeight: 600 }}>({items.length})</span></span>
              <ChevronRight size={16} color={MUTE} style={{ transform: isOpen ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
            </button>
            {isOpen && (
              <div style={{ marginTop: 7 }}>
                {items.map((s) => (
                  <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "10px 12px", marginBottom: 7 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{s.name}</span>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: RED_TEXT }}>{fmtNaira(s.price)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {active.length === 0 && <EmptyState icon={<Tag size={36} />} text="No price list items yet" />}
    </Sheet>
  );
}

/* ----------------------------- Duty roster (dates, week view, month view) ----------------------------- */

// Each shift belongs to one date (the day it starts). Nothing repeats. Dates are plain
// "YYYY-MM-DD" text worked out in UTC, so a phone's own time zone can't move them by a day.
const dateMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const msDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso, n) => msDate(dateMs(iso) + n * 86400000);
const weekdayOf = (iso) => new Date(dateMs(iso)).getUTCDay();
const mondayOf = (iso) => addDays(iso, -((weekdayOf(iso) + 6) % 7));
const monthStart = (iso) => `${iso.slice(0, 7)}-01`;
const onDate = (r, iso) => r.duty_date === iso;
const addMonths = (iso, n) => msDate(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + n, 1));
const showDate = (iso, opts) => new Date(dateMs(iso)).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
// The same day of the month in another month, or its last day if that month is shorter.
function sameDayInMonth(iso, n) {
  const first = addMonths(iso, n);
  const last = addDays(addMonths(first, 1), -1);
  const wanted = `${first.slice(0, 7)}-${iso.slice(8)}`;
  return wanted > last ? last : wanted;
}

// Previous / next arrows with the period between them, and a way back to today.
function PeriodNav({ label, onPrev, onNext, onToday, unit }) {
  const arrow = { background: SURFACE, border: "none", borderRadius: 10, padding: 8, cursor: "pointer", display: "flex", boxShadow: SHADOW_SOFT };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
      <button type="button" onClick={onPrev} aria-label={`Previous ${unit}`} style={arrow}><ChevronLeft size={16} color={MUTE} /></button>
      <div style={{ flex: 1, textAlign: "center", fontSize: 13.5, fontWeight: 700, color: INK }}>{label}</div>
      <button type="button" onClick={onToday} style={{ ...arrow, padding: "8px 10px", fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, color: TEAL_TEXT }}>Today</button>
      <button type="button" onClick={onNext} aria-label={`Next ${unit}`} style={arrow}><ChevronRight size={16} color={MUTE} /></button>
    </div>
  );
}

// One week of dated days, Monday first. Used by the roster view and editor. Today has a dot.
function DateTabs({ date, setDate }) {
  const today = todayISO();
  const monday = mondayOf(date);
  const sunday = addDays(monday, 6);
  return (
    <>
      <PeriodNav
        unit="week"
        label={`${showDate(monday, { day: "numeric", month: "short" })} – ${showDate(sunday, { day: "numeric", month: "short", year: "numeric" })}`}
        onPrev={() => setDate(addDays(date, -7))} onNext={() => setDate(addDays(date, 7))} onToday={() => setDate(today)}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 12 }}>
        {WEEKDAYS.map((w, i) => {
          const d = addDays(monday, i);
          const active = d === date;
          return (
            <button key={w.n} type="button" onClick={() => setDate(d)} aria-pressed={active} aria-label={showDate(d, { weekday: "long", day: "numeric", month: "long" })} style={{
              minWidth: 0, padding: "6px 0", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "inherit",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 1,
              background: active ? RED : SURFACE, color: active ? WHITE : MUTE,
              boxShadow: active ? "none" : SHADOW_SOFT,
            }}>
              <span style={{ fontSize: 10.5, fontWeight: 700 }}>{w.label}</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: active ? WHITE : INK }}>{Number(d.slice(8))}</span>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: d === today ? (active ? WHITE : RED) : "transparent" }} />
            </button>
          );
        })}
      </div>
    </>
  );
}

// A month at a glance: each date shows how many people are on duty. Tap one to see who.
function MonthGrid({ roster, date, setDate }) {
  const today = todayISO();
  const first = monthStart(date);
  const days = Number(addDays(addMonths(first, 1), -1).slice(8));
  const blanks = (weekdayOf(first) + 6) % 7; // empty squares before the 1st, with Monday first
  return (
    <>
      <PeriodNav
        unit="month" label={showDate(first, { month: "long", year: "numeric" })}
        onPrev={() => setDate(sameDayInMonth(date, -1))} onNext={() => setDate(sameDayInMonth(date, 1))} onToday={() => setDate(today)}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 12 }}>
        {WEEKDAYS.map((w) => <div key={w.n} style={{ textAlign: "center", fontSize: 10.5, fontWeight: 700, color: MUTE }}>{w.label}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = addDays(first, i);
          const count = new Set(roster.filter((r) => onDate(r, d)).map((r) => r.staff_id || r.staff_name)).size;
          const active = d === date;
          return (
            <button key={d} type="button" onClick={() => setDate(d)} aria-pressed={active} aria-label={`${showDate(d, { weekday: "long", day: "numeric", month: "long" })}: ${count} on duty`} style={{
              minWidth: 0, minHeight: 46, padding: "4px 0", borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
              background: active ? RED : "#edf6f6", border: `1.5px solid ${active ? RED : d === today ? RED : LINE}`,
            }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: active ? WHITE : d === today ? RED_TEXT : INK }}>{i + 1}</span>
              <span style={{
                fontSize: 10, fontWeight: 700, borderRadius: 999, padding: "1px 6px", visibility: count ? "visible" : "hidden",
                background: active ? "rgba(255,255,255,0.25)" : "rgba(93,178,182,0.18)", color: active ? WHITE : "#2f7f83",
              }}>{count}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function ViewToggle({ view, setView }) {
  return (
    <div style={{ display: "flex", gap: 4, background: SUBTLE, borderRadius: 12, padding: 4, marginBottom: 12 }}>
      {[["week", "Week"], ["month", "Month"]].map(([key, label]) => (
        <button key={key} type="button" onClick={() => setView(key)} aria-pressed={view === key} style={{
          flex: 1, padding: "8px 0", borderRadius: 9, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
          background: view === key ? "#edf6f6" : "transparent", color: view === key ? RED_TEXT : MUTE,
          boxShadow: view === key ? "0 1px 4px rgba(26,26,46,0.14)" : "none",
        }}>{label}</button>
      ))}
    </div>
  );
}

// A small calendar for putting the same shift on several dates at once. The date already chosen
// above is always included.
function DatePicker({ mainDate, picked, setPicked }) {
  const [month, setMonth] = useState(monthStart(mainDate));
  const days = Number(addDays(addMonths(month, 1), -1).slice(8));
  const blanks = (weekdayOf(month) + 6) % 7;
  const toggle = (d) => setPicked((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));
  return (
    <>
      <PeriodNav
        unit="month" label={showDate(month, { month: "long", year: "numeric" })}
        onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} onToday={() => setMonth(monthStart(todayISO()))}
      />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 10 }}>
        {WEEKDAYS.map((w) => <div key={w.n} style={{ textAlign: "center", fontSize: 10.5, fontWeight: 700, color: MUTE }}>{w.label}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = addDays(month, i);
          const on = d === mainDate || picked.includes(d);
          return (
            <button key={d} type="button" disabled={d === mainDate} onClick={() => toggle(d)} aria-pressed={on} aria-label={showDate(d, { weekday: "long", day: "numeric", month: "long" })} style={{
              minWidth: 0, minHeight: 38, borderRadius: 9, cursor: d === mainDate ? "default" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 800,
              background: on ? TEAL_TEXT : "#edf6f6", color: on ? WHITE : INK, border: `1.5px solid ${on ? TEAL : LINE}`,
            }}>{i + 1}</button>
          );
        })}
      </div>
    </>
  );
}

function MatronBadge() {
  return <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: TEAL_TEXT, color: WHITE, flexShrink: 0 }}>Matron</span>;
}

// Format a Postgres TIME ("08:00:00") as "8:00am".
function fmtDutyTime(t) {
  if (!t) return "";
  const [h, m] = String(t).split(":");
  let hh = Number(h); const ap = hh >= 12 ? "pm" : "am"; hh = hh % 12 || 12;
  return `${hh}:${m}${ap}`;
}
// Format a login/logout timestamp as a short 12-hour clock time (matches fmtDutyTime).
function fmtClock(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s/g, "").toLowerCase();
}
const byStart = (a, b) => String(a.start_time || "").localeCompare(String(b.start_time || ""));
// Minutes a login is after the rostered start (positive = late); null if unknown.
function minsLate(loginIso, startTime) {
  if (!loginIso || !startTime) return null;
  const d = new Date(loginIso);
  const [sh, sm] = String(startTime).split(":").map(Number);
  return (d.getHours() * 60 + d.getMinutes()) - (sh * 60 + sm);
}
// Duty hours text; falls back to the old shift name for rows created before the time change.
function dutyLabel(r) {
  if (!r.start_time) return r.shift || "";
  const overnight = r.end_time && String(r.end_time) < String(r.start_time);
  return `${fmtDutyTime(r.start_time)} – ${fmtDutyTime(r.end_time)}${overnight ? " (next day)" : ""}`;
}

// Week and month views of the roster. Time in/out is shown only to signed-in staff, and only for today.
function RosterBrowser({ roster, showAttendance = false }) {
  const [view, setView] = useState("week");
  const [date, setDate] = useState(todayISO());
  const [attendance, setAttendance] = useState([]);
  const isToday = date === todayISO();
  const withAttendance = showAttendance && isToday;
  useEffect(() => {
    if (!withAttendance) { setAttendance([]); return; }
    let live = true;
    api.get("/api/attendance/today").then((r) => { if (live) setAttendance(r || []); }).catch(() => {});
    return () => { live = false; };
  }, [withAttendance]);
  const dayRoster = roster.filter((r) => onDate(r, date)).sort(byStart);
  const att = (id) => attendance.find((a) => a.staff_id === id && new Date(a.login_at).toDateString() === new Date().toDateString());
  return (
    <>
      <ViewToggle view={view} setView={setView} />
      {view === "week" ? <DateTabs date={date} setDate={setDate} /> : <MonthGrid roster={roster} date={date} setDate={setDate} />}
      <div style={{ fontSize: 13.5, fontWeight: 700, color: INK, marginBottom: 8 }}>
        {showDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}{isToday ? " (today)" : ""}
      </div>
      {dayRoster.length === 0
        ? <EmptyState icon={<Users size={36} />} text="No one on duty this day" />
        : dayRoster.map((r) => {
          const a = withAttendance ? att(r.staff_id) : null;
          const late = a && !a.logout_at ? minsLate(a.login_at, r.start_time) : null;
          const status = !withAttendance ? null
            : !a ? { label: "Not in yet", color: FAINT }
            : a.logout_at ? { label: `Out ${fmtClock(a.logout_at)}`, color: MUTE }
            : late != null && late > 0 ? { label: `In ${fmtClock(a.login_at)} · ${late}m late`, color: "#b45309" }
            : { label: `In ${fmtClock(a.login_at)}`, color: TEAL_TEXT };
          return (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "9px 12px", marginBottom: 7 }}>
              <Avatar name={r.staff_name} role={r.staff_role} size={32} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, fontSize: 13.5, color: INK }}>{r.staff_name}</span>
                  {r.is_matron && <MatronBadge />}
                </div>
                <div style={{ fontSize: 11.5, color: FAINT, marginTop: 1 }}>{dutyLabel(r)}{r.note ? ` · ${r.note}` : ""}</div>
              </div>
              {status
                ? <div style={{ fontSize: 11, fontWeight: 700, color: status.color, textAlign: "right", flexShrink: 0 }}>{status.label}</div>
                : <RoleBadge role={r.staff_role} />}
            </div>
          );
        })}
    </>
  );
}

// The roster every signed-in staff member sees. Admins and the Matron also get an edit button.
function StaffRosterViewSheet({ rosterCol, onClose, onEdit }) {
  // Fetch afresh on opening, so changes made on another phone show up.
  useEffect(() => { rosterCol?.refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet title="Duty roster" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Tap a date to see who is on. Today also shows time in/out.</div>
      {onEdit && <GhostButton color={TEAL} onClick={onEdit}><CalendarClock size={14} /> Edit roster</GhostButton>}
      <div style={{ height: onEdit ? 12 : 0 }} />
      {rosterCol?.error && <ErrorBanner message={rosterCol.error} />}
      <RosterBrowser roster={rosterCol?.data || []} showAttendance />
    </Sheet>
  );
}

// The roster from the sign-in screen: look only, no PIN needed.
function PublicRosterSheet({ branch, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const all = await api.get("/api/public/staff-roster");
      setRows(all.filter((r) => !r.location_id || !branch || r.location_id === branch.id));
    } catch (e) { setError(e.message); }
  }, [branch]);
  useEffect(() => { load(); }, [load]);
  return (
    <Sheet title="Duty roster" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>View only. Tap a date to see who is on.</div>
      <ErrorBanner message={error} />
      {error && <GhostButton color={TEAL} onClick={load}><RotateCcw size={14} /> Try again</GhostButton>}
      {rows === null ? (!error && <SkeletonList count={3} />) : <RosterBrowser roster={rows} />}
    </Sheet>
  );
}

// Roster editor for Admins and the Matron — who is on duty, and their hours, on each date.
function ManageRoster({ rosterCol, staffCol, currentUser, onClose }) {
  const roster = rosterCol.data || [];
  const staff = (staffCol.data || []).filter((u) => u.active);
  const [view, setView] = useState("week");
  const [date, setDateOnly] = useState(todayISO());
  const [moreDates, setMoreDates] = useState(false);
  const [picked, setPicked] = useState([]);
  const [saved, setSaved] = useState("");
  // Ticked extra dates belong to the day they were chosen from, so they clear when it changes.
  const setDate = (d) => { setDateOnly(d); setPicked([]); setSaved(""); setError(""); };
  const dateLabel = showDate(date, { weekday: "short", day: "numeric", month: "short" });
  const dates = [date, ...picked.filter((d) => d !== date)];
  const [addStaff, setAddStaff] = useState("");
  const [startT, setStartT] = useState("08:00");
  const [endT, setEndT] = useState("17:00");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dayRoster = roster.filter((r) => onDate(r, date)).sort(byStart);
  useEffect(() => { rosterCol.refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const add = async () => {
    if (!addStaff) { setError("Choose a staff member"); return; }
    if (!startT || !endT) { setError("Pick a start and end time"); return; }
    setBusy(true); setError(""); setSaved("");
    try {
      const r = await rosterCol.create({ staffId: addStaff, dates, startTime: startT, endTime: endT, locationId: currentUser.location_id || undefined });
      const count = r?.added ?? dates.length;
      setSaved(`Added to ${count} ${count === 1 ? "date" : "dates"}.${r?.skipped ? ` ${r.skipped} already had this shift.` : ""}`);
      setAddStaff(""); setPicked([]); setMoreDates(false);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const removeOne = async (id) => { setError(""); try { await rosterCol.remove(id); } catch (e) { setError(e.message); } };

  return (
    <Sheet title="Manage duty roster" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Choose a date, then add who is on duty. Nothing repeats unless you tick more dates.</div>
      <ViewToggle view={view} setView={setView} />
      {view === "week" ? <DateTabs date={date} setDate={setDate} /> : <MonthGrid roster={roster} date={date} setDate={setDate} />}
      <div style={{ fontSize: 13.5, fontWeight: 700, color: INK, marginBottom: 8 }}>{showDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
      {dayRoster.length === 0 && <div style={{ fontSize: 12.5, color: FAINT, padding: "2px 2px 8px" }}>No one on duty on this date yet.</div>}
      {dayRoster.map((r) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 12, padding: "8px 10px 8px 12px", marginBottom: 7 }}>
          <Avatar name={r.staff_name} role={r.staff_role} size={30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{r.staff_name}</div>
            <div style={{ fontSize: 11, color: FAINT }}>{dutyLabel(r)}</div>
          </div>
          <TapButton onClick={() => removeOne(r.id)} aria-label={`Remove ${r.staff_name}`} style={{ background: `${RED}12`, color: RED_TEXT, border: "none", borderRadius: 9, padding: 6, cursor: "pointer", display: "flex" }}><X size={15} /></TapButton>
        </div>
      ))}
      <div style={{ marginTop: 6, padding: 12, background: "#ebf4f4", borderRadius: 12, border: `1px solid ${LINE}` }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: INK, marginBottom: 8 }}>Add a shift for {dateLabel}</div>
        <select value={addStaff} onChange={(e) => setAddStaff(e.target.value)} style={{ ...inputStyle, marginBottom: 8 }}>
          <option value="">Select staff{"…"}</option>
          {staff.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
        </select>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: MUTE, marginBottom: 3 }}>From</div>
            <input type="time" value={startT} onChange={(e) => setStartT(e.target.value)} style={inputStyle} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: MUTE, marginBottom: 3 }}>To</div>
            <input type="time" value={endT} onChange={(e) => setEndT(e.target.value)} style={inputStyle} />
          </div>
        </div>
        {startT && endT && endT < startT && <div style={{ fontSize: 11.5, color: MUTE, marginBottom: 8 }}>Night shift: it ends the next day, and is listed on the day it starts.</div>}
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, fontWeight: 600, color: INK, marginBottom: 10, cursor: "pointer" }}>
          <input type="checkbox" checked={moreDates} onChange={(e) => { setMoreDates(e.target.checked); setPicked([]); }} style={{ width: 18, height: 18, accentColor: TEAL }} />
          Put the same shift on more dates
        </label>
        {moreDates && <DatePicker key={date} mainDate={date} picked={picked} setPicked={setPicked} />}
        {/* Messages sit next to the button, so they are on screen when it is pressed. */}
        <ErrorBanner message={error} />
        {saved && <div role="status" style={{ fontSize: 12.5, fontWeight: 700, color: TEAL_TEXT, marginBottom: 8 }}>{saved}</div>}
        <PrimaryButton color={TEAL} onClick={add} disabled={busy || !addStaff}><Plus size={16} /> {dates.length > 1 ? `Add to ${dates.length} dates` : "Add to roster"}</PrimaryButton>
      </div>
    </Sheet>
  );
}

/* ----------------------------- Restock ----------------------------- */

function RestockSheet({ item, restocksCol, onClose }) {
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState(item.cost_price || "");
  const [supplier, setSupplier] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const q = Number(qty);
    if (!q || q <= 0) { setError("Enter a valid quantity"); return; }
    setBusy(true);
    try {
      await restocksCol.create({ itemId: item.id, qtyAdded: q, unitCost: unitCost || null, supplier });
      onClose();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet title={`Restock ${item.name}`} onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Current stock: {item.quantity} {item.unit}</div>
      <Field label={`Quantity received (${item.unit})`}><Input type="number" value={qty} onChange={(e) => { setQty(e.target.value); setError(""); }} placeholder="0" autoFocus /></Field>
      <Field label="Unit cost (₦, optional)"><Input type="number" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="0" /></Field>
      <Field label="Supplier (optional)"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. MedPlus Distributors" /></Field>
      {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}
      <PrimaryButton onClick={submit} color={TEAL} disabled={busy}><PackagePlus size={16} /> {busy ? "Saving..." : "Confirm restock"}</PrimaryButton>
    </Sheet>
  );
}

function RestockHistorySheet({ restocks, col, onClose }) {
  return (
    <Sheet title="Restock log" onClose={onClose}>
      {restocks.length === 0 ? (
        <EmptyState col={col} icon={<History size={36} />} text="No restocks recorded yet" />
      ) : (
        restocks.map((r) => (
          <div key={r.id} style={{ padding: "10px 0", borderTop: `1px solid #ebf4f4` }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{r.item_name}</div>
              <div style={{ fontSize: 11.5, color: FAINT }}>{fmtDate(r.date)}</div>
            </div>
            <div style={{ fontSize: 12.5, color: MUTE, marginTop: 3 }}>
              +{r.qty_added} {r.unit}{r.unit_cost ? ` \u00b7 ${fmtNaira(r.unit_cost)}/unit` : ""}{r.supplier ? ` \u00b7 ${r.supplier}` : ""}{r.created_by_name ? ` \u00b7 ${r.created_by_name}` : ""}
            </div>
          </div>
        ))
      )}
    </Sheet>
  );
}

/* ----------------------------- Inventory ----------------------------- */

function Inventory({ inventoryCol, restocksCol, currentUser, summary }) {
  const { data: inventory, create, update, remove } = inventoryCol;
  const [tab, setTab] = useState("pharmacy"); // "pharmacy" | "consumables"
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(null);
  const [showRestockHistory, setShowRestockHistory] = useState(false);
  const [restockFor, setRestockFor] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Pharmacy", quantity: "", unit: "tablets", reorderLevel: "", costPrice: "", sellingPrice: "", expiryDate: "", sellableOnline: false, requiresPrescription: false });

  const isPharmacy = (item) => (item.category || "").toLowerCase() === "pharmacy";
  const tabItems = inventory.filter((i) => tab === "pharmacy" ? isPharmacy(i) : !isPharmacy(i));
  const filtered = tabItems.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));
  const [shown, moreButton] = useMore(filtered, `${tab}|${query}`);
  const canAdd = can(currentUser, "stock.add");
  const canCorrect = can(currentUser, "stock.correct");
  const [adjust, setAdjust] = useState({ delta: "", reason: "" });
  const current = inventory.find((i) => i.id === sheet);

  const doAdjust = async () => {
    const delta = Number(adjust.delta);
    if (!delta || !adjust.reason.trim()) { setError("Enter a number (use a minus sign to take away) and a reason."); return; }
    setBusy(true); setError("");
    try {
      const r = await api.post(`/api/inventory/${sheet}/adjust`, { delta, reason: adjust.reason });
      await inventoryCol.refresh();
      setForm((f) => ({ ...f, quantity: r.quantity }));
      setAdjust({ delta: "", reason: "" });
      showSaved();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const openEdit = (item) => {
    setAdjust({ delta: "", reason: "" });
    setForm({
      name: item.name, category: item.category, quantity: item.quantity, unit: item.unit,
      reorderLevel: item.reorder_level, costPrice: item.cost_price, sellingPrice: item.selling_price,
      expiryDate: item.expiry_date ? item.expiry_date.slice(0, 10) : "",
      sellableOnline: !!item.sellable_online, requiresPrescription: !!item.requires_prescription,
    });
    setError(""); setSheet(item.id);
  };
  const openAdd = () => {
    const defaultCategory = tab === "pharmacy" ? "Pharmacy" : "Consumable";
    setForm({ name: "", category: defaultCategory, quantity: "", unit: "tablets", reorderLevel: "", costPrice: "", sellingPrice: "", expiryDate: "", sellableOnline: false, requiresPrescription: false });
    setError(""); setSheet("add");
  };

  const save = async () => {
    if (!form.name || form.quantity === "") return;
    setBusy(true);
    try {
      const body = { ...form, phone: form.phone ? cleanPhone(form.phone) : form.phone };
      const { quantity, ...details } = body; // the count is changed only by restock, dispensing or Adjust
      if (sheet === "add") await create(body);
      else await update(sheet, details);
      setSheet(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const removeItem = async (id) => {
    if (!window.confirm(`Remove "${current?.name || "this item"}" from stock? This can't be undone.`)) return;
    try { await remove(id); setSheet(null); } catch (e) { setError(e.message); }
  };

  const pharmacyCount = inventory.filter(isPharmacy).length;
  const consumablesCount = inventory.length - pharmacyCount;

  const TabBtn = ({ id, label, count }) => (
    <button onClick={() => { setTab(id); setQuery(""); }} style={{
      flex: 1, padding: "9px 0", fontWeight: 700, fontSize: 13.5, border: "none", cursor: "pointer",
      borderRadius: 10, transition: "all 0.15s",
      background: tab === id ? RED : "transparent",
      boxShadow: tab === id ? SHADOW_CHIP : "none",
      color: tab === id ? WHITE : MUTE,
    }}>
      {label} <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.75 }}>({count})</span>
    </button>
  );

  const lowStock = summary?.lowStockItems || [];
  const expiring = summary?.expiringItems || [];
  const [showExpiring, setShowExpiring] = useState(false);
  const [showLow, setShowLow] = useState(false);

  return (
    <div style={{ padding: "0 16px calc(160px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Stock" subtitle={inventoryCol.loaded ? `${inventory.length} items tracked` : "Loading..."} />
      <div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", background: SURFACE, boxShadow: SHADOW_TRACK, borderRadius: 14, padding: 5, gap: 6, marginBottom: 12 }}>
          <TabBtn id="pharmacy" label="Pharmacy" count={pharmacyCount} />
          <TabBtn id="consumables" label="Consumables" count={consumablesCount} />
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 4, alignItems: "center" }}>
          <div style={{ flex: 1 }}><SearchBar value={query} onChange={setQuery} placeholder={`Search ${tab === "pharmacy" ? "pharmacy" : "consumables"}...`} /></div>
          <button onClick={() => setShowRestockHistory(true)} className="neu-press" aria-label="Restock history" title="Restock history" style={{ background: SURFACE, boxShadow: SHADOW_CHIP, color: MUTE, border: "none", borderRadius: 12, padding: "11px 14px", fontWeight: 700, fontSize: 13.5, cursor: "pointer", flexShrink: 0 }}><PackagePlus size={15} /></button>
        </div>

        {expiring.length > 0 && (
          <Card style={{ marginBottom: 12, border: `1.5px solid ${RED}33` }}>
            <button type="button" aria-expanded={showExpiring} onClick={() => setShowExpiring((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              <CalendarClock size={16} color={RED} /><span style={{ fontWeight: 700, fontSize: 13.5, color: RED_TEXT }}>Expiring soon</span>
              <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: RED_TEXT }}>{expiring.length}</span>
              <ChevronRight size={16} color={FAINT} style={{ transform: showExpiring ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
            </button>
            {showExpiring && <div style={{ marginTop: 8 }}>
            {expiring.slice(0, 4).map((i) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13, borderTop: "1px solid #FBEAEA" }}>
                <span>{i.name}</span><span style={{ fontWeight: 700, color: RED_TEXT }}>{i.daysLeft < 0 ? "Expired: pull from shelf" : `${i.daysLeft}d left`}</span>
              </div>
            ))}
            {expiring.length > 4 && <div style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 700, marginTop: 6 }}>+{expiring.length - 4} more</div>}
            </div>}
          </Card>
        )}
        {lowStock.length > 0 && (
          <Card style={{ marginBottom: 12, border: `1.5px solid ${RED}33` }}>
            <button type="button" aria-expanded={showLow} onClick={() => setShowLow((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              <AlertTriangle size={16} color={RED} /><span style={{ fontWeight: 700, fontSize: 13.5, color: RED_TEXT }}>Low stock alert</span>
              <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: RED_TEXT }}>{lowStock.length}</span>
              <ChevronRight size={16} color={FAINT} style={{ transform: showLow ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
            </button>
            {showLow && <div style={{ marginTop: 8 }}>
            {lowStock.slice(0, 4).map((i) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13, borderTop: "1px solid #FBEAEA" }}>
                <span>{i.name}</span><span style={{ fontWeight: 700, color: RED_TEXT }}>{i.quantity} {i.unit} left</span>
              </div>
            ))}
            {lowStock.length > 4 && <div style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 700, marginTop: 6 }}>+{lowStock.length - 4} more</div>}
            </div>}
          </Card>
        )}
        {filtered.length === 0 ? (
          <EmptyState col={inventoryCol} icon={<Package size={40} />} text="No items yet" sub={`Tap + Add item to add ${tab === "pharmacy" ? "pharmacy stock" : "consumables"}`} />
        ) : (
          shown.map((item) => {
            const low = Number(item.quantity) <= Number(item.reorder_level || 0);
            const exp = daysUntil(item.expiry_date);
            const expired = exp !== null && exp < 0;
            const expiringSoon = exp !== null && exp >= 0 && exp <= EXPIRY_WARNING_DAYS;
            return (
              <Card key={item.id} flat style={{ marginBottom: 10, cursor: "pointer" }} onClickCapture={() => openEdit(item)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{item.name}</div>
                    <div style={{ fontSize: 12, color: FAINT, marginTop: 2 }}>{item.category} · updated {fmtDate(item.updated_at)}</div>
                    {item.sellable_online && <div style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10.5, fontWeight: 700, color: TEAL_TEXT, background: "#E7F5F5", padding: "2px 7px", borderRadius: 6, marginTop: 4 }}>Online{item.requires_prescription ? " \u00b7 Rx" : ""}</div>}
                    {(expired || expiringSoon) && <div style={{ fontSize: 11, color: RED_TEXT, fontWeight: 700, marginTop: 3, display: "flex", alignItems: "center", gap: 4 }}><AlertOctagon size={11} /> {expired ? "Expired" : `Expires in ${exp}d`}</div>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 700, color: low ? RED_TEXT : INK, fontSize: 15 }}>{item.quantity} <span style={{ fontSize: 11, color: FAINT, fontWeight: 500 }}>{item.unit}</span></div>
                    {low && <div style={{ fontSize: 10.5, color: RED_TEXT, fontWeight: 700 }}>Reorder now</div>}
                  </div>
                </div>
              </Card>
            );
          })
        )}
        {moreButton}
      </div>
      {canAdd && <FAB onClick={openAdd} label="Add item" />}

      {sheet && (
        <Sheet title={sheet === "add" ? "Add stock item" : canCorrect ? "Edit stock item" : "Stock item"} onClose={() => setSheet(null)}>
          <ErrorBanner message={error} />
          <fieldset disabled={sheet !== "add" && !canCorrect} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Field label="Item name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Paracetamol 500mg" /></Field>
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={["Pharmacy", "Consumable", "Lab Reagent", "Equipment"]} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label={sheet === "add" ? "Quantity" : "In stock now"} style={{ flex: 1 }}><Input type="number" min="0" value={form.quantity} readOnly={sheet !== "add"} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="0" style={sheet === "add" ? undefined : { background: SUBTLE }} /></Field>
            <Field label="Unit" style={{ flex: 1 }}><Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} options={UNITS} /></Field>
          </div>
          <Field label="Reorder level (alert when at/below this)"><Input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} placeholder="e.g. 10" /></Field>
          <Field label="Expiry date (optional)"><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label="Cost price (₦)" style={{ flex: 1 }}><Input type="number" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} placeholder="0" /></Field>
            <Field label="Selling price (₦)" style={{ flex: 1 }}><Input type="number" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} placeholder="0" /></Field>
          </div>
          <div style={{ marginBottom: 12, padding: "8px 12px", background: "#ebf4f4", borderRadius: 12, border: `1px solid ${LINE}` }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: TEAL_TEXT, letterSpacing: 0.4 }}>ONLINE PHARMACY</div>
            <div style={{ fontSize: 11.5, color: FAINT, marginBottom: 2 }}>Controls the Clinigram Telemedicine app</div>
            <ToggleRow label="Sell online" sub="Show this item in the telemedicine pharmacy" on={!!form.sellableOnline} onChange={(v) => setForm({ ...form, sellableOnline: v })} />
            {form.sellableOnline && (
              <ToggleRow label="Needs prescription" sub="Require a prescription to order online" on={!!form.requiresPrescription} onChange={(v) => setForm({ ...form, requiresPrescription: v })} />
            )}
          </div>
          </fieldset>
          {(sheet === "add" || canCorrect) && <PrimaryButton onClick={save} disabled={busy}><Save size={16} /> {busy ? "Saving..." : "Save item"}</PrimaryButton>}
          {sheet !== "add" && canCorrect && (
            <div style={{ marginTop: 12, padding: "10px 12px", border: `1px solid ${LINE}`, borderRadius: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Adjust count (damaged, expired, miscounted)</div>
              <div style={{ display: "flex", gap: 8 }}>
                <Input type="number" aria-label="Number to add or take away" value={adjust.delta} onChange={(e) => setAdjust({ ...adjust, delta: e.target.value })} placeholder="e.g. -5" style={{ width: 90 }} />
                <Input aria-label="Reason" value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="Reason" />
              </div>
              <GhostButton color={TEAL} onClick={doAdjust}>Apply adjustment</GhostButton>
            </div>
          )}
          {sheet !== "add" && canAdd && <GhostButton color={TEAL} onClick={() => { setRestockFor(inventory.find((i) => i.id === sheet)); setSheet(null); }}><PackagePlus size={14} /> Restock this item</GhostButton>}
          {sheet !== "add" && can(currentUser, "stock.delete") && <GhostButton onClick={() => removeItem(sheet)} color={RED}><Trash2 size={14} /> Remove item</GhostButton>}
        </Sheet>
      )}

      {showRestockHistory && <RestockHistorySheet col={restocksCol} restocks={restocksCol.data} onClose={() => setShowRestockHistory(false)} />}
      {restockFor && <RestockSheet item={restockFor} restocksCol={restocksCol} onClose={() => { setRestockFor(null); inventoryCol.refresh(); }} />}
    </div>
  );
}

/* ----------------------------- Cash reconciliation ----------------------------- */

function CashReconciliationSheet({ reconciliationsCol, onClose }) {
  const [actualCash, setActualCash] = useState("");
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [takings, setTakings] = useState(null);
  useEffect(() => { api.get("/api/reconciliations/today").then(setTakings).catch(() => {}); }, []);
  const breakdown = (t) => t && (
    <>
      <Row label="Cash received today" value={fmtNaira(t.cash)} color={TEAL} />
      <Row label="Bank transfers (not in the drawer)" value={fmtNaira(t.transfer)} />
      <Row label="Card (not in the drawer)" value={fmtNaira(t.card)} />
      {t.unspecified !== 0 && <Row label="Method not recorded" value={fmtNaira(t.unspecified)} color={RED} />}
    </>
  );

  const save = async () => {
    if (actualCash === "") return;
    setBusy(true);
    try {
      const r = await reconciliationsCol.create({ actualCash, note });
      setResult(r);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (showHistory) {
    return (
      <Sheet title="Reconciliation history" onClose={onClose} onBack={() => setShowHistory(false)}>
        {reconciliationsCol.data.length === 0 ? (
          <EmptyState col={reconciliationsCol} icon={<Banknote size={36} />} text="No reconciliations logged yet" />
        ) : (
          reconciliationsCol.data.map((r) => (
            <div key={r.id} style={{ padding: "10px 0", borderTop: `1px solid #ebf4f4` }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{fmtDate(r.date)}</div>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: Number(r.difference) === 0 ? TEAL_TEXT : RED_TEXT }}>{Number(r.difference) > 0 ? "+" : ""}{fmtNaira(r.difference)}</div>
              </div>
              <div style={{ fontSize: 12, color: MUTE }}>Expected {fmtNaira(r.expected_revenue)} · Counted {fmtNaira(r.actual_cash)} · {r.recorded_by_name}</div>
              {r.note && <div style={{ fontSize: 12, color: FAINT, marginTop: 2 }}>{r.note}</div>}
            </div>
          ))
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title="Daily cash reconciliation" onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 12 }}>Compares the cash received today with the cash actually counted at close of day. Transfers and card payments are listed but not expected in the drawer.</div>
      {error && <ErrorBanner message={error} />}
      {result ? (
        <>
          <Card style={{ marginBottom: 12 }}>
            {result.takings ? breakdown(result.takings) : <Row label="Expected today" value={fmtNaira(result.expectedRevenue)} color={TEAL} />}
            <Row label="Cash counted" value={fmtNaira(result.actualCash)} />
          </Card>
          <div style={{ textAlign: "center", fontWeight: 800, fontSize: 16, color: Number(result.difference) === 0 ? TEAL_TEXT : RED_TEXT, marginBottom: 14 }}>
            {Number(result.difference) === 0 ? "Balanced" : Number(result.difference) > 0 ? `+${fmtNaira(result.difference)} surplus` : `${fmtNaira(result.difference)} shortfall`}
          </div>
          <PrimaryButton color={RED} onClick={onClose}>Done</PrimaryButton>
        </>
      ) : (
        <>
          {takings && <Card style={{ marginBottom: 12 }}>{breakdown(takings)}</Card>}
          <Field label="Actual cash counted (₦)"><Input type="number" value={actualCash} onChange={(e) => setActualCash(e.target.value)} placeholder="0" autoFocus /></Field>
          <Field label="Note (optional)"><TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Any explanation for the difference" /></Field>
          <PrimaryButton onClick={save} color={RED} disabled={actualCash === "" || busy}><Banknote size={16} /> {busy ? "Saving..." : "Save reconciliation"}</PrimaryButton>
          <GhostButton onClick={() => setShowHistory(true)}><History size={14} /> View history</GhostButton>
        </>
      )}
    </Sheet>
  );
}

/* ----------------------------- Finance ----------------------------- */

function Finance({ transactionsCol, patientsCol, servicesCol, reconciliationsCol, summary, currentUser }) {
  const isAdmin = isAdminTier(currentUser.role);
  const seesWeek = currentUser.role === "Super Admin";
  const canLogExpense = can(currentUser, "money.expense");
  const { data: transactions, create, remove } = transactionsCol;
  const [filter, setFilter] = useState("all");
  const [sheet, setSheet] = useState(false);
  const [showReconcile, setShowReconcile] = useState(false);
  const [patientQuery, setPatientQuery] = useState("");
  const [linkedPatient, setLinkedPatient] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ type: "revenue", category: "Consultation", amount: "", date: todayISO(), note: "", paymentMethod: "cash" });

  const todaysTotal = (type) => transactions.filter((t) => t.type === type && String(t.date).slice(0, 10) === todayISO()).reduce((s, t) => s + Number(t.amount), 0);

  const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  const filtered = filter === "all" ? sorted : sorted.filter((t) => t.type === filter);

  const matchedPatients = patientQuery
    ? patientsCol.data.filter((p) => p.name.toLowerCase().includes(patientQuery.toLowerCase()) || p.hospital_number.toLowerCase().includes(patientQuery.toLowerCase())).slice(0, 5)
    : [];

  const openAdd = (type) => {
    setForm({ type, category: type === "revenue" ? "Consultation" : "Salaries", amount: "", date: todayISO(), note: "", paymentMethod: "cash" });
    setLinkedPatient(null); setPatientQuery(""); setError("");
    setSheet(true);
  };

  const matchingServices = servicesCol.data.filter((s) => s.category === form.category && s.active);

  const save = async () => {
    if (!(Number(form.amount) > 0)) { setError("Enter an amount more than zero."); return; }
    setBusy(true);
    try {
      await create({ ...form, linkedPatientName: linkedPatient ? linkedPatient.name : "", linkedHospitalNumber: linkedPatient ? linkedPatient.hospital_number : "" });
      setSheet(false);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const canLog = can(currentUser, "money.log");
  const [shown, moreButton] = useMore(filtered, filter);
  const removeTx = async (t) => {
    if (!window.confirm(`Delete this ${t.type}: ${t.category}, ${fmtNaira(t.amount)}? This can't be undone.`)) return;
    try { await remove(t.id); } catch (e) { window.alert(e.message); }
  };

  const catIcon = (cat) => {
    const map = { Consultation: Stethoscope, "Folder Opening": FileText, Procedure: Activity, Investigation: FlaskConical, Admission: BedDouble, "Pharmacy Sale": Pill };
    const Icon = map[cat] || Receipt;
    return <Icon size={16} />;
  };

  const topBarSubtitle = seesWeek && summary
    ? `Net this week: ${fmtNaira(summary.netPosition)}`
    : "Log consultation, procedure & other fees";

  return (
    <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Revenue & Expenditure" subtitle={topBarSubtitle} />
      <div style={{ display: "flex", gap: 10, marginTop: 8, marginBottom: 10 }}>
        <Stat icon={<TrendingUp size={15} color={TEAL} />} color={TEAL} label={seesWeek ? "Revenue (wk)" : "Revenue today"} value={fmtNaira(seesWeek ? summary?.revenue : todaysTotal("revenue"))} />
        <Stat icon={<TrendingDown size={15} color={RED} />} color={RED} label={seesWeek ? "Expenditure (wk)" : "Expenditure today"} value={fmtNaira(seesWeek ? summary?.expenditure : todaysTotal("expense"))} />
      </div>

      {canLog && <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <button className="neu-press" onClick={() => openAdd("revenue")} style={{ flex: 1, background: SURFACE, boxShadow: SHADOW_SOFT, color: TEAL_TEXT, border: "none", borderRadius: 999, padding: "11px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", justifyContent: "center", gap: 6 }}><Plus size={15} /> Revenue</button>
        {canLogExpense && <button className="neu-press" onClick={() => openAdd("expense")} style={{ flex: 1, background: SURFACE, boxShadow: SHADOW_SOFT, color: RED_TEXT, border: "none", borderRadius: 999, padding: "11px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", justifyContent: "center", gap: 6 }}><Plus size={15} /> Expense</button>}
      </div>}
      {canLog && <button className="neu-press" onClick={() => setShowReconcile(true)} style={{ width: "100%", marginBottom: 14, background: SURFACE, boxShadow: SHADOW_SOFT, color: INK, border: "none", borderRadius: 999, padding: "10px 0", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", justifyContent: "center", gap: 6 }}><Banknote size={15} color={RED} /> Daily cash reconciliation</button>}

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {["all", "revenue", "expense"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} style={{ border: "none", borderRadius: 20, padding: "6px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", boxShadow: SHADOW_CHIP, background: filter === f ? RED : SURFACE, color: filter === f ? WHITE : MUTE }}>{f === "all" ? "All" : f === "revenue" ? "Revenue" : "Expenses"}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState col={transactionsCol} icon={<Wallet size={40} />} text="No transactions yet" sub="Log your first revenue or expense" />
      ) : (
        shown.map((t) => (
          <Card key={t.id} flat style={{ marginBottom: 9, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flex: 1, minWidth: 0 }}>
              <div style={{ flexShrink: 0, width: 32, height: 32, borderRadius: 9, background: t.type === "revenue" ? "#EAF8F8" : "#FDEAEA", color: t.type === "revenue" ? TEAL_TEXT : RED_TEXT, display: "flex", alignItems: "center", justifyContent: "center" }}>{catIcon(t.category)}</div>
              <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t.category}</div>
                <div style={{ fontSize: 11.5, color: FAINT }}>{fmtDate(t.date)}{t.linked_patient_name ? ` \u00b7 ${t.linked_patient_name}` : ""}{t.note ? ` \u00b7 ${t.note}` : ""}{t.created_by_name ? ` \u00b7 ${t.created_by_name}` : ""}</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, whiteSpace: "nowrap" }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.type === "revenue" && Number(t.amount) >= 0 ? TEAL_TEXT : RED_TEXT }}>{(t.type === "revenue") === (Number(t.amount) >= 0) ? "+" : "\u2212"}{fmtNaira(Math.abs(Number(t.amount)))}</div>
              {isAdmin && t.category !== "Visit Payment" && <TapButton onClick={() => removeTx(t)} aria-label={`Delete ${t.category} ${fmtNaira(t.amount)}`} style={{ background: "none", border: "none", cursor: "pointer", padding: 8 }}><Trash2 size={15} color={MUTE} /></TapButton>}
            </div>
          </Card>
        ))
      )}
      {moreButton}

      {sheet && (
        <Sheet title={form.type === "revenue" ? "Log revenue" : "Log expense"} onClose={() => setSheet(false)}>
          <ErrorBanner message={error} />
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={form.type === "revenue" ? REVENUE_CATEGORIES : EXPENSE_CATEGORIES} /></Field>
          {form.type === "revenue" && matchingServices.length > 0 && (
            <Field label="Quick-fill from price list">
              <select defaultValue="" onChange={(e) => { const s = matchingServices.find((x) => x.id === e.target.value); if (s) setForm({ ...form, amount: s.price, note: s.name }); }} style={inputStyle}>
                <option value="">Choose a standard fee...</option>
                {matchingServices.map((s) => <option key={s.id} value={s.id}>{s.name} — {fmtNaira(s.price)}</option>)}
              </select>
            </Field>
          )}
          <Field label="Amount (₦)"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" /></Field>
          <Field label={form.type === "revenue" ? "Paid by" : "Paid with"}>
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} style={inputStyle}>
              <option value="cash">Cash</option><option value="transfer">Bank transfer</option><option value="card">Card</option>
            </select>
          </Field>
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          {form.type === "revenue" && (
            <Field label="Link to patient folder (optional)">
              {linkedPatient ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#FDEAEA", borderRadius: 10, padding: "9px 12px" }}>
                  <Link2 size={14} color={RED} />
                  <div style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{linkedPatient.name} <span style={{ color: FAINT, fontWeight: 500 }}>· HN {linkedPatient.hospital_number}</span></div>
                  <button onClick={() => setLinkedPatient(null)} aria-label="Unlink patient" style={{ background: "none", border: "none", cursor: "pointer" }}><X size={14} color={MUTE} /></button>
                </div>
              ) : (
                <>
                  <Input value={patientQuery} onChange={(e) => setPatientQuery(e.target.value)} placeholder="Search name or hospital number" />
                  {matchedPatients.length > 0 && (
                    <div style={{ marginTop: 6, border: `1px solid ${LINE}`, borderRadius: 10, overflow: "hidden" }}>
                      {matchedPatients.map((p) => (
                        <button key={p.id} onClick={() => { setLinkedPatient(p); setPatientQuery(""); }} style={{ width: "100%", textAlign: "left", padding: "9px 12px", background: "#edf6f6", border: "none", borderBottom: `1px solid ${LINE}`, cursor: "pointer", fontSize: 13 }}><b>{p.name}</b> <span style={{ color: FAINT }}>HN {p.hospital_number}</span></button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </Field>
          )}
          <Field label="Note (optional)"><TextArea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. additional details" /></Field>
          <PrimaryButton onClick={save} disabled={busy} color={form.type === "revenue" ? TEAL : RED}><Save size={16} /> {busy ? "Saving..." : `Save ${form.type}`}</PrimaryButton>
        </Sheet>
      )}

      {showReconcile && <CashReconciliationSheet reconciliationsCol={reconciliationsCol} onClose={() => setShowReconcile(false)} />}
    </div>
  );
}

/* ----------------------------- Patients ----------------------------- */

// A phone number lets a clinic patient later be linked to their Clinigram telemedicine account.
const cleanPhone = (v) => String(v || "").replace(/[ \t\-()]/g, "");
const phoneProblem = (v) => (/^\+?[0-9]{10,15}$/.test(cleanPhone(v)) ? "" : "Enter a valid phone number (e.g. 08012345678)");

const RELATIONSHIPS = ["Head of family", "Father", "Mother", "Spouse", "Son", "Daughter", "Sibling", "Grandparent", "Other"];
const BLANK_PATIENT = { allergies: "", name: "", hospitalNumber: "", phone: "", note: "", gender: "", age: "", relationship: "" };
const BLANK_FAMILY = { name: "", familyNumber: "", phone: "", note: "" };

// The family's number plus the next unused -01, -02...
function nextMemberNumber(family, patients) {
  const taken = new Set(patients.map((p) => String(p.hospital_number).trim().toLowerCase()));
  for (let n = 1; ; n++) {
    const candidate = `${family.family_number}-${String(n).padStart(2, "0")}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

const familyTitle = (name) => (/family\s*$/i.test(name) ? name : `${name} family`);

function Patients({ patientsCol, familiesCol, currentUser }) {
  const { data: patients, create, update, remove } = patientsCol;
  const families = familiesCol.data;
  const [view, setView] = useState("patients"); // "patients" | "families"
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(null); // "add" or a patient id
  const [famSheet, setFamSheet] = useState(null); // "add" or a family id
  const [editingFamily, setEditingFamily] = useState(false);
  const [picking, setPicking] = useState(false); // choosing an existing folder to put in the family
  const [pickQuery, setPickQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(BLANK_PATIENT);
  const [famForm, setFamForm] = useState(BLANK_FAMILY);
  const [convertFrom, setConvertFrom] = useState(null); // the patient whose folder is being converted

  const q = query.trim().toLowerCase();
  const has = (v) => String(v || "").toLowerCase().includes(q);
  const membersOf = (id) => patients.filter((p) => p.family_id === id)
    .sort((x, y) => String(x.hospital_number).localeCompare(String(y.hospital_number), undefined, { numeric: true }));
  const familyById = new Map(families.map((f) => [f.id, f]));
  const filtered = patients.filter((p) => has(p.name) || has(p.hospital_number));
  const filteredFamilies = families.filter((f) => has(f.name) || has(f.family_number) || membersOf(f.id).some((p) => has(p.name) || has(p.hospital_number)));
  // The main list shows each folder once: someone in a family is inside that family's folder.
  const allFolders = [
    ...filtered.filter((p) => !familyById.has(p.family_id)).map((p) => ({ patient: p, at: p.created_at })),
    ...filteredFamilies.map((f) => ({ family: f, at: f.created_at })),
  ].sort((x, y) => new Date(y.at) - new Date(x.at));
  const family = famSheet && famSheet !== "add" ? familyById.get(famSheet) : null;
  const member = sheet && sheet !== "add" ? patients.find((p) => p.id === sheet) : null;
  // The family this patient sheet belongs to: the one being added to, or the member's own.
  const sheetFamily = sheet === "add" ? family : member?.family_id ? familyById.get(member.family_id) : null;

  const openAdd = () => { setForm(BLANK_PATIENT); setError(""); setSheet("add"); };
  const openAddMember = () => { setForm({ ...BLANK_PATIENT, hospitalNumber: nextMemberNumber(family, patients), phone: family.phone || "" }); setError(""); setSheet("add"); };
  const openEdit = (p) => { setForm({ allergies: p.allergies || "", name: p.name, hospitalNumber: p.hospital_number, phone: p.phone, note: p.note, gender: p.gender || "", age: p.age || "", relationship: p.relationship || "" }); setError(""); setSheet(p.id); };
  const openFamily = (id) => { setFamSheet(id); setEditingFamily(false); setPicking(false); setConfirmDelete(false); setError(""); };
  const openNewFamily = () => { setFamForm(BLANK_FAMILY); setConvertFrom(null); openFamily("add"); };
  const startEditFamily = () => { setFamForm({ name: family.name, familyNumber: family.family_number, phone: family.phone || "", note: family.note || "" }); setError(""); setEditingFamily(true); };

  // Runs a save, showing any failure on the open sheet.
  const attempt = async (work) => {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const save = async () => {
    // A new folder may leave the number blank: the server then assigns the next one.
    if (!form.name || (sheet !== "add" && !form.hospitalNumber)) { setError("Enter the patient's name" + (sheet === "add" ? "." : " and hospital number.")); return; }
    // New folders need a phone; older ones may predate this rule, so only check if one is entered.
    const pErr = sheet === "add" || form.phone ? phoneProblem(form.phone) : "";
    if (pErr) { setError(pErr); return; }
    await attempt(async () => {
      const { relationship, allergies, ...details } = form;
      // Sent only when it was actually changed, so roles that can't see it never blank it.
      if (allergies !== (member?.allergies || "")) details.allergies = allergies;
      if (sheet === "add") {
        const r = await create(sheetFamily ? { ...details, familyId: sheetFamily.id, relationship } : details);
        if (r.hospitalNumber) showSaved(`Saved. Folder number: ${r.hospitalNumber}`);
      } else {
        const r = await update(sheet, details);
        if (sheetFamily && relationship !== (member.relationship || "")) {
          await api.put(`/api/patients/${sheet}/family`, { familyId: sheetFamily.id, relationship });
          await patientsCol.refresh();
        }
        // Confirm the edit was recorded in the audit trail, naming what changed.
        showSaved(r?.changed?.length ? `Saved & logged: changed ${r.changed.join(", ")}` : "Saved & logged to the audit trail");
      }
      setSheet(null);
    });
  };
  const removeIt = async (id) => {
    if (!window.confirm(`Remove ${member?.name || "this patient"}'s folder? This can't be undone.`)) return;
    try { await remove(id); setSheet(null); } catch (e) { setError(e.message); }
  };
  const canWrite = can(currentUser, "patients.write");
  const canAllergies = can(currentUser, "allergies.edit");
  const canDelete = can(currentUser, "patients.delete");
  // Numbers that two unrelated folders share, so someone can sort them out.
  const numberOwners = new Map();
  for (const p of patients) {
    const n = String(p.hospital_number || "").trim().toLowerCase();
    if (!numberOwners.has(n)) numberOwners.set(n, new Set());
    numberOwners.get(n).add(p.family_id || p.id);
  }
  const sharesNumber = (p) => (numberOwners.get(String(p.hospital_number || "").trim().toLowerCase())?.size || 0) > 1;
  const [shownFolders, moreFolders] = useMore(allFolders, `${view}|${q}`);

  const saveFamilyDetails = async () => {
    if (!famForm.name.trim() || (famSheet !== "add" && !famForm.familyNumber.trim())) { setError(famSheet === "add" ? "Enter the family name." : "Family name and folder number are required."); return; }
    const pErr = famForm.phone ? phoneProblem(famForm.phone) : "";
    if (pErr) { setError(pErr); return; }
    await attempt(async () => {
      if (famSheet === "add" && convertFrom) {
        const { familyId } = await api.post(`/api/patients/${convertFrom.id}/make-family`, famForm);
        await Promise.all([familiesCol.refresh(), patientsCol.refresh()]);
        setConvertFrom(null); setView("families"); openFamily(familyId);
        showSaved("Family folder created");
      } else if (famSheet === "add") {
        const r = await familiesCol.create(famForm);
        setFamSheet(r.id); // stay here, ready to add the members
        if (r.familyNumber) showSaved(`Saved. Folder number: ${r.familyNumber}`);
      } else {
        await familiesCol.update(famSheet, famForm);
        setEditingFamily(false);
      }
    });
  };
  const setMembership = (patientId, familyId) => attempt(async () => {
    await api.put(`/api/patients/${patientId}/family`, { familyId });
    await patientsCol.refresh();
    setPicking(false); setPickQuery(""); setSheet(null);
  });
  const deleteFamily = () => attempt(async () => {
    await familiesCol.remove(famSheet);
    await patientsCol.refresh();
    setFamSheet(null);
  });

  // The family registration form, filled in from this patient's folder for checking and editing.
  const startConvert = () => {
    setFamForm({ name: member.name.trim().split(/\s+/).pop(), familyNumber: member.hospital_number, phone: member.phone || "", note: member.note || "" });
    setConvertFrom(member);
    setSheet(null);
    openFamily("add");
  };

  const members = family ? membersOf(family.id) : [];
  const pickMatches = picking && pickQuery.trim()
    ? patients.filter((p) => !p.family_id && (p.name.toLowerCase().includes(pickQuery.trim().toLowerCase()) || String(p.hospital_number).toLowerCase().includes(pickQuery.trim().toLowerCase()))).slice(0, 8)
    : [];
  const initial = (name) => (
    <div style={{ width: 36, height: 36, borderRadius: 18, background: "#FDEAEA", color: RED_TEXT, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, flexShrink: 0 }}>{name.trim().charAt(0).toUpperCase()}</div>
  );
  const row = (key, onClick, icon, title, sub, style) => (
    <Card key={key} flat style={{ marginBottom: 9, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, ...style }} onClickCapture={onClick}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
        {icon}
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div><div style={{ fontSize: 12, color: FAINT }}>{sub}</div></div>
      </div>
      <ChevronRight size={17} color="#d3e4e4" />
    </Card>
  );
  const count = (n) => `${n} member${n === 1 ? "" : "s"}`;
  const familyRow = (f) => {
    // While searching, name the members who matched so it's clear why this folder came up.
    const matched = q ? membersOf(f.id).filter((p) => has(p.name) || has(p.hospital_number)).map((p) => p.name) : [];
    return row(f.id, () => openFamily(f.id),
      <div style={{ width: 36, height: 36, borderRadius: 12, background: `${TEAL}1a`, color: TEAL_TEXT, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Folder size={18} /></div>,
      familyTitle(f.name), `No: ${f.family_number} · ${count(membersOf(f.id).length)}${matched.length ? ` · ${matched.join(", ")}` : ""}`);
  };

  return (
    <div style={{ padding: "0 16px calc(160px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Patient Folders" subtitle={patientsCol.loaded ? `${patients.length} patients · ${families.length} family folder${families.length === 1 ? "" : "s"}` : "Loading..."}>
        <SearchBar value={query} onChange={setQuery} placeholder="Search name or hospital number..." />
      </TopBar>
      {/* The top bar is hidden on computer screens, so they get their own copy of the search box. */}
      <div className="fm-desktop-only" style={{ paddingTop: 16 }}>
        <SearchBar value={query} onChange={setQuery} placeholder="Search name or hospital number..." />
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        {[["patients", "All folders"], ["families", "Family folders"]].map(([id, label]) => (
          <button key={id} onClick={() => { haptic(); setView(id); }} style={{ flex: 1, padding: "9px 0", borderRadius: 999, border: `1.5px solid ${view === id ? RED : LINE}`, background: view === id ? "#FDEAEA" : SURFACE, boxShadow: view === id ? SHADOW_TRACK : SHADOW_CHIP, color: view === id ? RED_TEXT : MUTE, fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{label}</button>
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        {view === "patients" ? (
          allFolders.length === 0 ? (
            <EmptyState col={patientsCol} icon={<Users size={40} />} text={q ? "No matching patient" : "No patient folders yet"} sub={q ? "Check the spelling or try the hospital number" : "Tap + Add folder to register a patient"} />
          ) : (
            shownFolders.map(({ patient: p, family: f }) => f ? familyRow(f) : row(p.id, () => openEdit(p), initial(p.name), p.name,
              <>HN: {p.hospital_number}{sharesNumber(p) && <b style={{ color: RED_TEXT }}> · number shared with another folder</b>}{p.allergies && <b style={{ color: RED_TEXT }}> · Allergies</b>}</>))
          )
        ) : filteredFamilies.length === 0 ? (
          <EmptyState col={familiesCol} icon={<Users size={40} />} text={q ? "No matching family" : "No family folders yet"} sub={q ? "Check the spelling or try the folder number" : "Tap + Add family to create one"} />
        ) : (
          filteredFamilies.map(familyRow)
        )}
        {view === "patients" && moreFolders}
      </div>
      {canWrite && (view === "patients" ? <FAB onClick={openAdd} label="Add folder" /> : <FAB onClick={openNewFamily} label="Add family" />)}

      {famSheet && !sheet && (
        <Sheet title={famSheet === "add" ? "New family folder" : editingFamily ? "Edit family details" : family ? familyTitle(family.name) : "Family folder"} onClose={() => setFamSheet(null)}>
          <ErrorBanner message={error} />
          {famSheet === "add" || editingFamily ? (
            <>
              <Field label="Family name"><Input value={famForm.name} onChange={(e) => setFamForm({ ...famForm, name: e.target.value })} placeholder="e.g. Adeyemi" /></Field>
              <Field label="Family folder number"><Input value={famForm.familyNumber} onChange={(e) => setFamForm({ ...famForm, familyNumber: e.target.value })} placeholder={famSheet === "add" ? "Leave blank to number automatically" : "e.g. CG-2026-0142"} /></Field>
              <Field label="Family phone (optional)"><Input value={famForm.phone} onChange={(e) => setFamForm({ ...famForm, phone: e.target.value })} placeholder="08012345678" /></Field>
              <Field label="Note (optional)"><TextArea value={famForm.note} onChange={(e) => setFamForm({ ...famForm, note: e.target.value })} placeholder="e.g. home address" /></Field>
              {famSheet === "add" && convertFrom && <div style={{ fontSize: 11.5, color: FAINT, marginBottom: 10, lineHeight: 1.5 }}>{convertFrom.name} becomes the first member and keeps the number {convertFrom.hospital_number} and all their records.</div>}
              <PrimaryButton onClick={saveFamilyDetails} disabled={busy} color={RED}><Save size={16} /> {busy ? "Saving..." : famSheet === "add" ? "Create family folder" : "Save family details"}</PrimaryButton>
            </>
          ) : family ? (
            <>
              <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>No: {family.family_number}{family.phone ? ` · ${family.phone}` : ""} · {count(members.length)}{family.note ? <div style={{ color: FAINT, marginTop: 2 }}>{family.note}</div> : null}</div>
              {members.length === 0 && <div style={{ fontSize: 13, color: FAINT, marginBottom: 10 }}>No members yet. Each member you add gets their own folder inside this one.</div>}
              {members.map((p) => row(p.id, () => openEdit(p), initial(p.name), p.name, `${p.relationship ? `${p.relationship} · ` : ""}HN: ${p.hospital_number}`, { padding: 13 }))}
              <PrimaryButton onClick={openAddMember} color={RED}><Plus size={16} /> Add new member</PrimaryButton>
              {picking ? (
                <Field label="Add a patient who already has a folder" style={{ marginTop: 10 }}>
                  <Input value={pickQuery} onChange={(e) => setPickQuery(e.target.value)} placeholder="Search by name or hospital number" />
                  {pickMatches.map((p) => (
                    <button key={p.id} disabled={busy} onClick={() => setMembership(p.id, family.id)} style={{ width: "100%", textAlign: "left", padding: "10px 12px", background: "#edf6f6", border: `1px solid ${LINE}`, borderRadius: 10, marginTop: 6, cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>
                      <b>{p.name}</b> <span style={{ color: FAINT }}>HN {p.hospital_number}</span>
                    </button>
                  ))}
                  {pickQuery.trim() && pickMatches.length === 0 && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 5 }}>No match among patients who aren't already in a family.</div>}
                </Field>
              ) : (
                <GhostButton onClick={() => { setPicking(true); setPickQuery(""); }} color={TEAL}><Users size={14} /> Add existing patient</GhostButton>
              )}
              <GhostButton onClick={startEditFamily} color={MUTE}>Edit family details</GhostButton>
              {canDelete && (confirmDelete
                ? <GhostButton onClick={deleteFamily} color={RED}><Trash2 size={14} /> Tap again to delete. Members keep their own folders.</GhostButton>
                : <GhostButton onClick={() => setConfirmDelete(true)} color={RED}><Trash2 size={14} /> Delete family folder</GhostButton>)}
            </>
          ) : (
            <div style={{ fontSize: 13, color: FAINT }}>Loading...</div>
          )}
        </Sheet>
      )}

      {sheet && (
        <Sheet title={sheet === "add" ? (sheetFamily ? `New member · ${familyTitle(sheetFamily.name)}` : "New patient folder") : "Edit patient folder"} onClose={() => setSheet(null)}>
          <ErrorBanner message={error} />
          {member && !member.family_id && (
            <div style={{ marginBottom: 12 }}>
              <PrimaryButton onClick={startConvert} disabled={busy} color={TEAL}><Folder size={16} /> Convert to family folder</PrimaryButton>
            </div>
          )}
          {!canAllergies && member?.allergies && <div style={{ color: RED_TEXT, fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Allergies: {member.allergies}</div>}
          {canAllergies && <Field label="Allergies"><Input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} placeholder="Drug or food allergies, or None known" /></Field>}
          <Field label="Patient name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></Field>
          <Field label="Hospital number"><Input value={form.hospitalNumber} onChange={(e) => setForm({ ...form, hospitalNumber: e.target.value })} placeholder={sheet === "add" ? "Leave blank to number automatically" : "e.g. CG-2026-0142"} /></Field>
          {sheetFamily && (
            <Field label="Relationship in the family (optional)">
              <select value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} style={inputStyle}>
                <option value="">Select...</option>
                {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
          )}
          <Field label="Gender (optional)">
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} style={inputStyle}>
              <option value="">Select...</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </Field>
          <Field label="Age (optional)"><Input value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="e.g. 34 or ADULT" /></Field>
          <Field label="Phone"><Input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="08012345678" /></Field>
          <Field label="Note (optional)"><TextArea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Any reference note" /></Field>
          <div style={{ fontSize: 11.5, color: FAINT, marginBottom: 10, lineHeight: 1.5 }}>Recorded under Clinigram's lawful basis for healthcare service delivery, per NDPA 2023.</div>
          {(canWrite || canAllergies) && <PrimaryButton onClick={save} disabled={busy} color={RED}><Save size={16} /> {busy ? "Saving..." : "Save folder"}</PrimaryButton>}
          {sheet !== "add" && <PatientClinicalHistory patientId={sheet} user={currentUser} />}
          {member && sheetFamily && <GhostButton onClick={() => setMembership(member.id, null)} color={MUTE}>Remove from {familyTitle(sheetFamily.name)}</GhostButton>}
          {sheet !== "add" && canDelete && <GhostButton onClick={() => removeIt(sheet)} color={RED}><Trash2 size={14} /> Remove folder</GhostButton>}
        </Sheet>
      )}
    </div>
  );
}

/* ----------------------------- Visits ----------------------------- */

function OpenVisitSheet({ patients, patientsCol, visitsCol, onClose, onOpened }) {
  const [mode, setMode] = useState("registered"); // "registered" | "walkin" | "register"
  const [patientQuery, setPatientQuery] = useState("");
  const [patient, setPatient] = useState(null);
  const [walkinName, setWalkinName] = useState("");
  const [regForm, setRegForm] = useState({ name: "", hospitalNumber: "", phone: "", gender: "", age: "", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const matchedPatients = patientQuery
    ? patients.filter((p) => p.name.toLowerCase().includes(patientQuery.toLowerCase()) || p.hospital_number.toLowerCase().includes(patientQuery.toLowerCase())).slice(0, 5)
    : [];

  const submit = async () => {
    setError("");
    if (mode === "registered" && !patient) { setError("Pick a patient folder or switch to walk-in"); return; }
    if (mode === "walkin" && !walkinName.trim()) { setError("Enter the patient's name"); return; }
    if (mode === "register" && !regForm.name.trim()) { setError("Name is required"); return; }
    if (mode === "register" && phoneProblem(regForm.phone)) { setError(phoneProblem(regForm.phone)); return; }
    setBusy(true);
    try {
      let payload;
      if (mode === "registered") {
        payload = { patientId: patient.id, patientName: patient.name, hospitalNumber: patient.hospital_number };
      } else if (mode === "walkin") {
        payload = { patientName: walkinName.trim() };
      } else {
        const newPatient = await patientsCol.create({ ...regForm, phone: cleanPhone(regForm.phone) });
        const number = newPatient.hospitalNumber || regForm.hospitalNumber; // assigned when left blank
        payload = { patientId: newPatient.id, patientName: regForm.name, hospitalNumber: number };
        setPatient({ id: newPatient.id, name: regForm.name, hospital_number: number });
        setMode("registered");
      }
      const visit = await visitsCol.create(payload);
      onOpened(visit);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const MODES = [
    { id: "registered", label: "Registered" },
    { id: "walkin", label: "Walk-in" },
    { id: "register", label: "Register new" },
  ];

  return (
    <Sheet title="Open a visit" onClose={onClose}>
      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        {MODES.map((m) => (
          <button key={m.id} onClick={() => { setMode(m.id); setError(""); }} style={{ flex: 1, padding: "8px 0", borderRadius: 10, border: `1.5px solid ${mode === m.id ? RED : LINE}`, background: mode === m.id ? "#FDEAEA" : "#edf6f6", color: mode === m.id ? RED_TEXT : MUTE, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>{m.label}</button>
        ))}
      </div>

      {mode === "registered" && (
        <Field label="Patient folder">
          {patient ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#FDEAEA", borderRadius: 10, padding: "9px 12px" }}>
              <Avatar name={patient.name} role="Front Desk" size={26} />
              <div style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{patient.name} <span style={{ color: FAINT, fontWeight: 500 }}>· HN {patient.hospital_number}</span></div>
              <button onClick={() => setPatient(null)} style={{ background: "none", border: "none", cursor: "pointer" }}><X size={15} color={MUTE} /></button>
            </div>
          ) : (
            <>
              <Input value={patientQuery} onChange={(e) => setPatientQuery(e.target.value)} placeholder="Search by name or hospital number" />
              {matchedPatients.length > 0 && (
                <div style={{ marginTop: 6, border: `1px solid ${LINE}`, borderRadius: 10, overflow: "hidden" }}>
                  {matchedPatients.map((p) => (
                    <button key={p.id} onClick={() => { setPatient(p); setPatientQuery(""); }} style={{ width: "100%", textAlign: "left", padding: "9px 12px", background: "#edf6f6", border: "none", borderBottom: `1px solid ${LINE}`, cursor: "pointer", fontSize: 13 }}>
                      <b>{p.name}</b> <span style={{ color: FAINT }}>HN {p.hospital_number}</span>
                    </button>
                  ))}
                </div>
              )}
              {matchedPatients.length === 0 && patientQuery && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 5 }}>No match — use Walk-in or Register new.</div>}
            </>
          )}
        </Field>
      )}

      {mode === "walkin" && (
        <Field label="Patient name">
          <Input value={walkinName} onChange={(e) => setWalkinName(e.target.value)} placeholder="Enter patient name" />
          <div style={{ fontSize: 11.5, color: FAINT, marginTop: 5 }}>No folder created — consultations unavailable for walk-ins.</div>
        </Field>
      )}

      {mode === "register" && (
        <>
          <Field label="Patient name"><Input value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} placeholder="Full name" /></Field>
          <Field label="Hospital number"><Input value={regForm.hospitalNumber} onChange={(e) => setRegForm({ ...regForm, hospitalNumber: e.target.value })} placeholder="Leave blank to number automatically" /></Field>
          <Field label="Gender (optional)">
            <select value={regForm.gender} onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })} style={inputStyle}>
              <option value="">Select...</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </Field>
          <Field label="Age (optional)"><Input value={regForm.age} onChange={(e) => setRegForm({ ...regForm, age: e.target.value })} placeholder="e.g. 34 or ADULT" /></Field>
          <Field label="Phone"><Input value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} placeholder="08012345678" /></Field>
        </>
      )}

      {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}
      <PrimaryButton onClick={submit} color={RED} disabled={busy}><Stethoscope size={16} /> {busy ? "Opening..." : mode === "register" ? "Register & open visit" : "Open visit"}</PrimaryButton>
    </Sheet>
  );
}

const VISIT_ITEM_TYPES = [
  { id: "service", label: "Service" },
  { id: "medication", label: "Medication" },
  { id: "investigation", label: "Investigation" },
];

function VisitDetailSheet({ visitId, inventory, services, patients, onClose, onMutate, currentUser }) {
  const [visit, setVisit] = useState(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceError, setInvoiceError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [itemType, setItemType] = useState("service");
  const [refId, setRefId] = useState("");
  const [qty, setQty] = useState("1");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [closeReason, setCloseReason] = useState("");
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [writeOffReason, setWriteOffReason] = useState("");
  const [showWriteOff, setShowWriteOff] = useState(false);
  const [writeOffBusy, setWriteOffBusy] = useState(false);
  const [showLetterForm, setShowLetterForm] = useState(false);
  const [letterBusy, setLetterBusy] = useState(false);
  const [letterError, setLetterError] = useState("");
  const [letterForm, setLetterForm] = useState({ date: "", body: "", doctorName: "", doctorTitles: "" });

  const refresh = useCallback(async () => {
    try { setVisit(await api.get(`/api/visits/${visitId}`)); }
    catch (e) { setError(e.message); }
  }, [visitId]);

  useEffect(() => { refresh(); }, [refresh]);

  const isWalkin = visit && (!visit.hospital_number || visit.hospital_number === "null");
  const referenceOptions = itemType === "medication" ? inventory.filter((i) => Number(i.quantity) > 0 && !(daysUntil(i.expiry_date) < 0))
    : itemType === "investigation" ? services.filter((s) => s.active && s.category === "Investigation")
    : services.filter((s) => s.active && s.category !== "Investigation" && (!isWalkin || s.category !== "Consultation"));

  const addItem = async () => {
    if (!refId) { setError("Choose what to add"); return; }
    setBusy(true); setError("");
    try {
      await api.post(`/api/visits/${visitId}/items`, { itemType, referenceId: refId, quantity: Number(qty) || 1 });
      setRefId(""); setQty("1");
      await refresh(); onMutate();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const addPayment = async () => {
    const amt = Number(payAmount);
    if (!amt || amt <= 0) { setError("Enter a valid payment amount"); return; }
    if (amt > Number(visit.outstanding_balance) + 0.005) { setError(`Only ${fmtNaira(visit.outstanding_balance)} is still owed. Add the charges first, or enter a smaller amount.`); return; }
    setBusy(true); setError("");
    try {
      await api.post(`/api/visits/${visitId}/payments`, { amount: amt, paymentMethod: payMethod });
      setPayAmount("");
      await refresh(); onMutate();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const voidPayment = async (p) => {
    const reason = window.prompt(`Void the ${fmtNaira(p.amount)} ${p.payment_method} payment? It stays on record with an opposite entry.\n\nReason:`);
    if (reason === null) return;
    if (!reason.trim()) { setError("A reason is needed to void a payment."); return; }
    setError("");
    try {
      await api.post(`/api/visits/${visitId}/payments/${p.id}/void`, { reason });
      await refresh(); onMutate();
    } catch (e) { setError(e.message); }
  };

  const closeVisit = async () => {
    setBusy(true); setError("");
    try {
      await api.put(`/api/visits/${visitId}/close`, { outstandingReason: closeReason });
      await refresh(); onMutate();
      setShowCloseConfirm(false);
      setCloseReason("");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const generateInvoice = async () => {
    setInvoiceError("");
    // Open the tab synchronously, on the click itself, so the browser doesn't
    // treat the later async navigation as a popup and block it.
    const tab = window.open("", "_blank");
    setInvoiceBusy(true);
    try {
      const patient = patients.find((p) => p.id === visit.patient_id);
      const blob = await postForBlob("/api/documents/invoice", {
        visitId,
        patient: { name: visit.patient_name, gender: patient?.gender || "", age: patient?.age || "", mrn: visit.hospital_number },
      });
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      if (tab) tab.close();
      setInvoiceError(e.message);
    } finally {
      setInvoiceBusy(false);
    }
  };

  const generateLetter = async () => {
    setLetterError("");
    const tab = window.open("", "_blank");
    setLetterBusy(true);
    try {
      const patient = patients.find((p) => p.id === visit.patient_id);
      const blob = await postForBlob("/api/documents/medical-letter", {
        date: letterForm.date || new Date().toLocaleDateString("en-GB"),
        patient: { name: visit.patient_name, gender: patient?.gender || "", age: patient?.age || "", folder: visit.hospital_number },
        body: letterForm.body.split("\n").map((s) => s.trim()).filter(Boolean),
        closing: "Thank you.",
        doctorName: letterForm.doctorName,
        doctorTitles: letterForm.doctorTitles.split("\n").map((s) => s.trim()).filter(Boolean),
      });
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setShowLetterForm(false);
    } catch (e) {
      if (tab) tab.close();
      setLetterError(e.message);
    } finally {
      setLetterBusy(false);
    }
  };

  const tryClose = () => { setShowCloseConfirm(true); };

  const writeOff = async () => {
    setWriteOffBusy(true); setError("");
    try {
      await api.put(`/api/visits/${visitId}/write-off`, { reason: writeOffReason });
      setShowWriteOff(false); setWriteOffReason("");
      await refresh(); onMutate();
    } catch (e) { setError(e.message); }
    finally { setWriteOffBusy(false); }
  };

  if (!visit) return <Sheet title="Visit" onClose={onClose}><div role="status" aria-label="Loading"><SkeletonList /></div></Sheet>;

  const isOpen = visit.status === "open";
  const canVisit = can(currentUser, "visits.write");
  const canPay = can(currentUser, "payments.take");
  const voided = new Set(visit.payments.map((p) => p.reverses_id).filter(Boolean));

  return (
    <Sheet title={`Visit · ${visit.patient_name}`} onClose={onClose}>
      <div style={{ fontSize: 12, color: FAINT, marginBottom: 10 }}>HN {visit.hospital_number} · Opened {fmtDateTime(visit.opened_at)} by {visit.opened_by_name}</div>

      {!canViewClinical(currentUser.role) && <AllergyNotice visitId={visitId} />}

      <ClinicalSection visitId={visitId} visitOpen={visit.status === "open"} user={currentUser} patientId={visit.patient_id} inventory={inventory} visitMeds={(visit.items || []).filter((it) => it.item_type === "medication")} onDispensed={() => { refresh(); onMutate(); }} />

      {visit.items.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          {visit.items.map((it) => (
            <div key={it.id} style={{ padding: "7px 0", borderTop: `1px solid #ebf4f4` }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ fontSize: 13 }}>{it.description} <span style={{ color: FAINT }}>×{it.quantity}</span></div>
                <div style={{ fontSize: 13 }}>{fmtNaira(it.total_price)}</div>
              </div>
              {it.recorded_by_name && <div style={{ fontSize: 11, color: FAINT, marginTop: 1 }}>{it.recorded_by_name} ({it.recorded_by_role})</div>}
              {isOpen && canVisit && <VisitItemActions visitId={visitId} item={it} onChanged={async () => { await refresh(); onMutate(); }} />}
            </div>
          ))}
        </div>
      )}

      {isOpen && canVisit && (
        <Field label="Add to visit">
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {VISIT_ITEM_TYPES.map((t) => (
              <button key={t.id} onClick={() => { setItemType(t.id); setRefId(""); }} style={{ flex: 1, border: "none", borderRadius: 8, padding: "7px 0", fontSize: 11.5, fontWeight: 700, cursor: "pointer", background: itemType === t.id ? TEAL_TEXT : "#ebf4f4", color: itemType === t.id ? WHITE : MUTE }}>{t.label}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <select aria-label="Item to add" value={refId} onChange={(e) => setRefId(e.target.value)} style={{ ...inputStyle, flex: 2, minWidth: 0 }}>
              <option value="">Select...</option>
              {referenceOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}{itemType === "medication" ? ` (${o.quantity} ${o.unit} left)` : ` — ${fmtNaira(o.price)}`}
                </option>
              ))}
            </select>
            <Input aria-label="Quantity" type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} style={{ flex: 1 }} />
          </div>
          <TapButton onClick={addItem} disabled={busy} style={{ marginTop: 8, width: "100%", background: "#EAF8F8", color: TEAL_TEXT, border: "none", borderRadius: 10, padding: "9px 0", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", justifyContent: "center", gap: 5 }}><Plus size={14} /> Add</TapButton>
        </Field>
      )}

      <Card style={{ marginBottom: 12 }}>
        <Row label="Total charged" value={fmtNaira(visit.total_amount)} />
        <Row label="Amount paid" value={fmtNaira(visit.amount_paid)} color={TEAL} />
        {Number(visit.discount_amount) > 0 && <Row label="Discount / write-off" value={`−${fmtNaira(visit.discount_amount)}`} color={MUTE} />}
        <Row label="Outstanding balance" value={fmtNaira(visit.outstanding_balance)} color={Number(visit.outstanding_balance) > 0 ? RED : TEAL} bold />
      </Card>

      {isOpen && canPay && (
        <Field label="Record payment">
          <div style={{ display: "flex", gap: 8 }}>
            <Input aria-label="Payment amount" type="number" min="0" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount" style={{ flex: 2 }} />
            <select aria-label="Payment method" value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={{ ...inputStyle, flex: 1 }}>
              <option value="cash">Cash</option>
              <option value="transfer">Transfer</option>
              <option value="card">Card</option>
            </select>
          </div>
          <TapButton onClick={addPayment} disabled={busy} style={{ marginTop: 8, width: "100%", background: "#EAF8F8", color: TEAL_TEXT, border: "none", borderRadius: 10, padding: "9px 0", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", justifyContent: "center", gap: 5 }}><Banknote size={14} /> Record payment</TapButton>
        </Field>
      )}

      {visit.payments.length > 0 && (
        <Field label="Payment history">
          {visit.payments.map((p) => (
            <div key={p.id} style={{ padding: "6px 0", borderTop: `1px solid #ebf4f4` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: MUTE }}>
                <span>{fmtDate(p.date)} · {p.payment_method}</span><span style={{ fontWeight: 700, color: INK }}>{fmtNaira(p.amount)}</span>
              </div>
              <div style={{ fontSize: 11, color: FAINT, marginTop: 1 }}>{Number(p.amount) < 0 ? "Voided" : "Recorded"} by {p.recorded_by_name} ({p.recorded_by_role}){voided.has(p.id) ? " · this payment was voided" : ""}</div>
              {Number(p.amount) > 0 && !voided.has(p.id) && can(currentUser, "payments.void") && (
                <button onClick={() => voidPayment(p)} style={{ background: "none", border: "none", padding: "4px 0", color: RED_TEXT, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Void payment</button>
              )}
            </div>
          ))}
        </Field>
      )}

      {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}

      {isOpen && canVisit && !showCloseConfirm && (
        <PrimaryButton onClick={tryClose} color={RED} disabled={busy}><Lock size={16} /> Close visit</PrimaryButton>
      )}
      {isOpen && showCloseConfirm && (
        <div style={{ background: "#FFF8E7", border: `1px solid #F5C842`, borderRadius: 12, padding: "14px 14px 10px" }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Close this visit?</div>
          {Number(visit.outstanding_balance) > 0 ? (
            <div style={{ fontSize: 12.5, color: RED_TEXT, marginBottom: 10 }}>
              There is an outstanding balance of <strong>{fmtNaira(visit.outstanding_balance)}</strong>. If the patient hasn't paid in full, consider leaving the visit open and closing it when payment is complete.
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>
              Has the patient paid in full? Visits should be left open if payment is still expected — you won't be able to add charges or payments after closing.
            </div>
          )}
          {Number(visit.outstanding_balance) > 0 && (
            <Field label="Reason for outstanding balance">
              <TextArea value={closeReason} onChange={(e) => setCloseReason(e.target.value)} placeholder="e.g. patient to pay balance on next visit" />
            </Field>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <div style={{ flex: 1 }}><GhostButton onClick={() => { setShowCloseConfirm(false); setCloseReason(""); }}>Cancel</GhostButton></div>
            <div style={{ flex: 1 }}><PrimaryButton onClick={closeVisit} color={RED} disabled={busy}>
              <Lock size={14} /> {Number(visit.outstanding_balance) > 0 ? "Close anyway" : "Yes, close"}
            </PrimaryButton></div>
          </div>
        </div>
      )}
      {!isOpen && (
        <div style={{ fontSize: 12, color: FAINT, textAlign: "center" }}>Closed {fmtDateTime(visit.closed_at)} by {visit.closed_by_name}{visit.outstanding_reason ? ` — ${visit.outstanding_reason}` : ""}</div>
      )}
      {!isOpen && Number(visit.outstanding_balance) > 0 && !showWriteOff && can(currentUser, "balance.writeoff") && (
        <GhostButton color={MUTE} onClick={() => setShowWriteOff(true)}><Eraser size={14} /> Write off ₦{Number(visit.outstanding_balance).toLocaleString()} balance</GhostButton>
      )}
      {!isOpen && showWriteOff && (
        <div style={{ background: "#ebf4f4", border: `1px solid ${LINE}`, borderRadius: 12, padding: "12px 14px 10px" }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Write off outstanding balance</div>
          <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>This will clear the <strong>{fmtNaira(visit.outstanding_balance)}</strong> outstanding balance. It will no longer appear on the dashboard.</div>
          <Field label="Reason (optional)">
            <TextArea value={writeOffReason} onChange={(e) => setWriteOffReason(e.target.value)} placeholder="e.g. patient unable to pay, waived by management" />
          </Field>
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <div style={{ flex: 1 }}><GhostButton onClick={() => { setShowWriteOff(false); setWriteOffReason(""); }}>Cancel</GhostButton></div>
            <div style={{ flex: 1 }}><PrimaryButton onClick={writeOff} color={RED} disabled={writeOffBusy}><Eraser size={14} /> {writeOffBusy ? "Writing off..." : "Confirm write-off"}</PrimaryButton></div>
          </div>
        </div>
      )}
      {invoiceError && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginTop: 8 }}>{invoiceError}</div>}
      <PrimaryButton onClick={generateInvoice} color={TEAL} disabled={invoiceBusy}><FileText size={16} /> {invoiceBusy ? "Generating..." : "Generate Invoice"}</PrimaryButton>
      {!showLetterForm && canWriteMedicalDocs(currentUser) && (
        <GhostButton color={TEAL} onClick={() => { setLetterForm({ date: new Date().toLocaleDateString("en-GB"), body: "", doctorName: "", doctorTitles: "" }); setLetterError(""); setShowLetterForm(true); }}>
          <ScrollText size={15} /> Generate Letter
        </GhostButton>
      )}
      {showLetterForm && (
        <div style={{ background: "#ebf4f4", border: `1px solid ${LINE}`, borderRadius: 12, padding: "12px 14px 10px", marginTop: 4 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Medical / Referral Letter</div>
          <Field label="Date"><Input value={letterForm.date} onChange={(e) => setLetterForm({ ...letterForm, date: e.target.value })} placeholder="e.g. 02/07/2026" /></Field>
          <Field label="Body (one paragraph per line)"><TextArea value={letterForm.body} onChange={(e) => setLetterForm({ ...letterForm, body: e.target.value })} placeholder={"This is to certify that...\nThe above-named patient..."} style={{ minHeight: 100 }} /></Field>
          <Field label="Doctor name"><Input value={letterForm.doctorName} onChange={(e) => setLetterForm({ ...letterForm, doctorName: e.target.value })} placeholder="e.g. Dr Idowu O.T" /></Field>
          <Field label="Doctor title(s) (one per line)"><TextArea value={letterForm.doctorTitles} onChange={(e) => setLetterForm({ ...letterForm, doctorTitles: e.target.value })} placeholder={"Resident Family Physician\n& Medical Director"} /></Field>
          {letterError && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{letterError}</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <div style={{ flex: 1 }}><GhostButton onClick={() => setShowLetterForm(false)}>Cancel</GhostButton></div>
            <div style={{ flex: 1 }}><PrimaryButton onClick={generateLetter} color={TEAL} disabled={letterBusy || !letterForm.body.trim() || !letterForm.doctorName.trim()}><ScrollText size={14} /> {letterBusy ? "Generating..." : "Generate"}</PrimaryButton></div>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Visits({ visitsCol, patientsCol, inventoryCol, servicesCol, onMutate, currentUser }) {
  const { data: visits } = visitsCol;
  const [query, setQuery] = useState("");
  const [showOpen, setShowOpen] = useState(false);
  const [activeVisitId, setActiveVisitId] = useState(null);
  const [view, setView] = useState("open");

  const dayOf = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const today = dayOf(Date.now());
  const VIEWS = [
    ["open", "Open", (v) => v.status === "open"],
    ["today", "Today", (v) => dayOf(v.opened_at) === today],
    ["owing", "Owing", (v) => Number(v.outstanding_balance) > 0],
    ["all", "All", () => true],
  ];
  const q = query.trim().toLowerCase();
  // A search looks through every visit, whichever list is showing.
  const filtered = q
    ? visits.filter((v) => v.patient_name.toLowerCase().includes(q) || (v.hospital_number || "").toLowerCase().includes(q))
    : visits.filter(VIEWS.find(([id]) => id === view)[2]);
  const [shown, moreButton] = useMore(filtered, `${view}|${q}`);
  const canVisit = can(currentUser, "visits.write");

  return (
    <div style={{ padding: "0 16px calc(160px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Visits" subtitle={visitsCol.loaded ? `${visits.filter((v) => v.status === "open").length} open visit(s)` : "Loading..."}>
        <SearchBar value={query} onChange={setQuery} placeholder="Search patient or hospital number..." />
      </TopBar>
      <div className="fm-desktop-only" style={{ paddingTop: 16 }}>
        <SearchBar value={query} onChange={setQuery} placeholder="Search patient or hospital number..." />
      </div>
      {!q && (
        <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
          {VIEWS.map(([id, label, match]) => (
            <button key={id} aria-pressed={view === id} onClick={() => setView(id)} style={{ flex: 1, padding: "9px 0", borderRadius: 999, border: `1.5px solid ${view === id ? RED : LINE}`, background: view === id ? "#FDEAEA" : SURFACE, boxShadow: view === id ? SHADOW_TRACK : SHADOW_CHIP, color: view === id ? RED_TEXT : MUTE, fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{label}{id === "open" || id === "owing" ? ` (${visits.filter(match).length})` : ""}</button>
          ))}
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        {filtered.length === 0 ? (
          <EmptyState col={visitsCol} icon={<Stethoscope size={40} />} text={q ? "No matching visit" : view === "all" ? "No visits yet" : "Nothing here"} sub={q ? "Check the spelling or try the hospital number" : view === "all" ? "Tap + Open visit to start one" : "Choose All to see every visit"} />
        ) : (
          shown.map((v) => (
            <Card key={v.id} flat style={{ marginBottom: 9, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }} onClickCapture={() => setActiveVisitId(v.id)}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{v.patient_name} <span style={{ fontSize: 11, fontWeight: 700, color: v.status === "open" ? TEAL_TEXT : FAINT, marginLeft: 4 }}>{v.status === "open" ? "OPEN" : "CLOSED"}</span></div>
                <div style={{ fontSize: 12, color: FAINT }}>{v.hospital_number ? `HN ${v.hospital_number} · ` : "Walk-in · "}{fmtNaira(v.total_amount)}{Number(v.outstanding_balance) > 0 ? ` · ${fmtNaira(v.outstanding_balance)} owed` : ""}</div>
                <div style={{ fontSize: 11.5, color: v.status === "open" && dayOf(v.opened_at) !== today ? RED_TEXT : FAINT }}>Opened {dayOf(v.opened_at) === today ? "today" : fmtDate(v.opened_at)}</div>
              </div>
              <ChevronRight size={17} color="#d3e4e4" />
            </Card>
          ))
        )}
        {moreButton}
      </div>
      {canVisit && <FAB onClick={() => setShowOpen(true)} label="Open visit" />}

      {showOpen && (
        <OpenVisitSheet
          patients={patientsCol.data}
          patientsCol={patientsCol}
          visitsCol={visitsCol}
          onClose={() => setShowOpen(false)}
          onOpened={(visit) => { setShowOpen(false); setActiveVisitId(visit.id); }}
        />
      )}

      {activeVisitId && (
        <VisitDetailSheet
          visitId={activeVisitId}
          inventory={inventoryCol.data}
          services={servicesCol.data}
          patients={patientsCol.data}
          onClose={() => { setActiveVisitId(null); visitsCol.refresh(); }}
          onMutate={() => { visitsCol.refresh(); inventoryCol.refresh(); onMutate(); }}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

/* ----------------------------- Lab Report Generator ----------------------------- */

const FBC_PARAMS = [
  { parameter: "WBC", unit: "10^3/UL", range: "4 - 11" },
  { parameter: "Neutrophil %", unit: "%", range: "40 - 70" },
  { parameter: "Lymphocyte %", unit: "%", range: "20 - 40" },
  { parameter: "Monocyte %", unit: "%", range: "2 - 12" },
  { parameter: "Eosinophil %", unit: "%", range: "0.0 - 5.0" },
  { parameter: "Basophil %", unit: "%", range: "0.0 - 2.0" },
  { parameter: "Neutrophil #", unit: "10^3/UL", range: "2.0 - 7.5" },
  { parameter: "Lymphocyte #", unit: "10^3/UL", range: "1.0 - 4.5" },
  { parameter: "Eosinophil #", unit: "10^3/UL", range: "0.04 - 0.40" },
  { parameter: "Basophil #", unit: "10^3/UL", range: "0 - 0.1" },
  { parameter: "Monocyte #", unit: "10^3/UL", range: "0.2 - 0.8" },
  { parameter: "RBC", unit: "10^6/UL", range: "4.5 - 6.5" },
  { parameter: "HGB", unit: "g/dl", range: "11.5 - 16.0" },
  { parameter: "HCT", unit: "%", range: "37 - 47" },
  { parameter: "MCV", unit: "FL", range: "78 - 100" },
  { parameter: "MCH", unit: "Pg", range: "27.0 - 32.0" },
  { parameter: "MCHC", unit: "g/dl", range: "31.0 - 37.0" },
  { parameter: "RDW-CV", unit: "%", range: "11.0 - 16.0" },
  { parameter: "RDW-SD", unit: "FL", range: "35.0 - 56.0" },
  { parameter: "PLT", unit: "10^3/UL", range: "150 - 400" },
  { parameter: "MPV", unit: "FL", range: "6.5 - 12.0" },
  { parameter: "PDW", unit: "FL", range: "9.0 - 17.0" },
  { parameter: "PCT", unit: "%", range: "0.108 - 0.282" },
];

const INVESTIGATION_PRESETS = {
  "Finding": ["MP microscopy", "Serum PT (Pregnancy Test)", "Widal Test", "VDRL", "HIV Screening", "Hepatitis B Ag", "Other"],
  "Table": ["FBC (Full Blood Count)", "Lipid Profile", "Liver Function Test", "Kidney Function Test", "Random Blood Sugar", "Fasting Blood Sugar", "Other"],
  "M/C/S": ["M/C/S"],
  "Table + Text": ["FBC (Full Blood Count)", "Lipid Profile", "Liver Function Test", "Kidney Function Test", "Widal Test", "MP microscopy", "Other"],
};

const MAX_REPORT_COLUMNS = 5;
let reportSectionId = 0;
const newReportTable = () => ({ id: ++reportSectionId, type: "table", columns: ["Parameter", "Unit", "Result", "Ref Range"], rows: [["", "", "", ""]] });
const newReportText = () => ({ id: ++reportSectionId, type: "text", text: "" });
const hasTypedContent = (s) => (s.type === "text" ? s.text.trim() !== "" : s.rows.some((r) => r.some((c) => c.trim())));

// The "Table + Text" report: the user's own tables and text boxes, printed in this order.
function ReportSections({ sections, setSections }) {
  const patch = (id, change) => setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...change(s) } : s)));
  const removeSection = (s) => {
    if (hasTypedContent(s) && !window.confirm("Remove this section and what you typed in it?")) return;
    setSections((prev) => prev.filter((x) => x.id !== s.id));
  };
  const addColumn = (s) => patch(s.id, (t) => ({ columns: [...t.columns, ""], rows: t.rows.map((r) => [...r, ""]) }));
  const removeColumn = (s, col) => {
    if (s.rows.some((r) => r[col].trim()) && !window.confirm("Remove this column and what you typed in it?")) return;
    patch(s.id, (t) => ({ columns: t.columns.filter((_, i) => i !== col), rows: t.rows.map((r) => r.filter((_, i) => i !== col)) }));
  };

  const iconButton = { background: "none", border: "none", color: RED_TEXT, cursor: "pointer", padding: 4 };
  const linkButton = { background: "none", border: "none", color: TEAL_TEXT, fontSize: 12.5, fontWeight: 700, cursor: "pointer", padding: "4px 0" };
  const dashedButton = { flex: 1, background: "none", border: `1.5px dashed ${LINE}`, borderRadius: 10, padding: "9px 14px", fontSize: 12.5, fontWeight: 700, color: MUTE, cursor: "pointer" };
  const cell = { padding: "8px 6px", fontSize: 13, borderRadius: 10, minWidth: 0 };
  const pairGrid = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 6 };

  return (
    <div style={{ marginBottom: 12 }}>
      {sections.map((s, n) => {
        const label = `${s.type === "table" ? "Table" : "Text"} ${sections.slice(0, n + 1).filter((x) => x.type === s.type).length}`;
        return (
          <div key={s.id} style={{ background: SURFACE, borderRadius: 14, padding: "10px 12px", marginBottom: 10, boxShadow: SHADOW_SOFT }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: MUTE, textTransform: "uppercase" }}>{label}</span>
              <button type="button" onClick={() => removeSection(s)} style={{ ...linkButton, color: RED_TEXT }}>Remove</button>
            </div>
            {s.type === "text" ? (
              <TextArea aria-label={label} value={s.text} onChange={(e) => patch(s.id, () => ({ text: e.target.value }))} placeholder="Type a comment or explanation" />
            ) : (
              <>
                <div style={{ fontSize: 10.5, color: FAINT, marginBottom: 4 }}>Column headings (tap to rename)</div>
                <div style={{ ...pairGrid, marginBottom: 10 }}>
                  {s.columns.map((c, col) => (
                    <div key={col} style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
                      <Input aria-label={`${label} heading ${col + 1}`} value={c} onChange={(e) => patch(s.id, (t) => ({ columns: t.columns.map((x, i) => (i === col ? e.target.value : x)) }))} placeholder="Heading" style={{ ...cell, fontWeight: 700 }} />
                      {s.columns.length > 1 && <button type="button" onClick={() => removeColumn(s, col)} aria-label={`Remove column ${c || col + 1}`} style={iconButton}><X size={12} /></button>}
                    </div>
                  ))}
                </div>
                {/* Each row is stacked two to a line, so five columns still fit a phone without scrolling sideways. */}
                {s.rows.map((r, row) => (
                  <div key={row} style={{ borderTop: `1px solid ${LINE}`, paddingTop: 6, marginBottom: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: FAINT }}>Row {row + 1}</span>
                      <button type="button" onClick={() => patch(s.id, (t) => ({ rows: t.rows.filter((_, i) => i !== row) }))} aria-label="Remove row" style={iconButton}><X size={14} /></button>
                    </div>
                    <div style={pairGrid}>
                      {r.map((v, col) => (
                        <label key={col} style={{ minWidth: 0, fontSize: 10.5, color: MUTE, gridColumn: col === 0 ? "1 / -1" : "auto" }}>
                          {s.columns[col] || `Column ${col + 1}`}
                          <Input aria-label={`${label} row ${row + 1} ${s.columns[col] || `column ${col + 1}`}`} value={v} onChange={(e) => patch(s.id, (t) => ({ rows: t.rows.map((x, i) => (i === row ? x.map((y, j) => (j === col ? e.target.value : y)) : x)) }))} style={cell} />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <button type="button" onClick={() => patch(s.id, (t) => ({ rows: [...t.rows, t.columns.map(() => "")] }))} style={linkButton}>+ Row</button>
                  {s.columns.length < MAX_REPORT_COLUMNS && <button type="button" onClick={() => addColumn(s)} style={linkButton}>+ Column</button>}
                </div>
              </>
            )}
          </div>
        );
      })}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => setSections((prev) => [...prev, newReportTable()])} style={dashedButton}>+ Add table</button>
        <button type="button" onClick={() => setSections((prev) => [...prev, newReportText()])} style={dashedButton}>+ Add text</button>
      </div>
    </div>
  );
}

function emptyTableRow() {
  return { parameter: "", unit: "", result: "", range: "" };
}

function LabReportSheet({ onClose }) {
  const [reportType, setReportType] = useState("Finding");
  const [investigation, setInvestigation] = useState("");
  const [customInvestigation, setCustomInvestigation] = useState("");
  const [sample, setSample] = useState("BLOOD");
  const [finding, setFinding] = useState("");
  const [patient, setPatient] = useState({ name: "", gender: "", age: "", mrn: "", regNo: "", diagnosis: "" });
  const [meta, setMeta] = useState({ regDate: todayISO(), reportDate: todayISO(), referredBy: "" });
  const [rows, setRows] = useState(FBC_PARAMS.map((p) => ({ ...p, result: "" })));
  const [urineMicro, setUrineMicro] = useState([
    { description: "Epithelial cells", result: "" },
    { description: "Pus cells", result: "" },
    { description: "RBC", result: "" },
    { description: "Others", result: "" },
  ]);
  const [sections, setSections] = useState(() => [newReportTable(), newReportText()]);
  const [mcsSample, setMcsSample] = useState("URINE");
  const [urineColor, setUrineColor] = useState("");
  const [urineAppearance, setUrineAppearance] = useState("");
  const [urineCulture, setUrineCulture] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const resolvedInvestigation = investigation === "Other" ? customInvestigation : investigation;

  const updateRow = (i, field, val) => {
    setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: val } : r));
  };
  const addRow = () => setRows((prev) => [...prev, emptyTableRow()]);
  const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

  const updateMicroRow = (i, field, val) => {
    setUrineMicro((prev) => prev.map((r, idx) => idx === i ? { ...r, [field]: val } : r));
  };

  const handleTypeChange = (t) => {
    setReportType(t);
    setInvestigation("");
    if (t === "Table") setRows(FBC_PARAMS.map((p) => ({ ...p, result: "" })));
    if (t === "M/C/S") setInvestigation("M/C/S");
  };

  const handleInvestigationChange = (v) => {
    setInvestigation(v);
    if (v === "FBC (Full Blood Count)") {
      setRows(FBC_PARAMS.map((p) => ({ ...p, result: "" })));
    } else if (v !== "Other") {
      setRows([emptyTableRow()]);
    }
  };

  const generate = async () => {
    if (!patient.name.trim()) { setError("Patient name is required"); return; }
    if (!resolvedInvestigation.trim()) { setError("Investigation name is required"); return; }
    if (!patient.gender) { setError("Choose the patient's gender"); return; }
    if (reportType === "M/C/S" && !urineCulture.trim()) { setError("Enter the culture result"); return; }
    if (reportType === "Finding" && !finding.trim()) { setError("Finding / result is required"); return; }
    if (reportType === "Table" && rows.every((r) => !r.result.trim())) { setError("Enter at least one result"); return; }
    if (reportType === "Table + Text" && !sections.some(hasTypedContent)) { setError("Fill in a table or a text box"); return; }
    setError(""); setBusy(true);
    // Opened on the tap itself, or phones block it as a pop-up once the report has been built.
    const tab = window.open("", "_blank");
    try {
      let body;
      const fmtDate = (d) => {
        const x = new Date(d);
        return x.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
      };
      const patientPayload = { ...patient, age: patient.age || "—" };
      const metaPayload = { ...meta, regDate: fmtDate(meta.regDate), reportDate: fmtDate(meta.reportDate) };

      if (reportType === "Finding") {
        body = { reportType: "finding", investigation: resolvedInvestigation, sample, finding, patient: patientPayload, meta: metaPayload };
      } else if (reportType === "Table + Text") {
        body = { reportType: "sections", investigation: resolvedInvestigation, sample, sections, patient: patientPayload, meta: metaPayload };
      } else if (reportType === "M/C/S") {
        body = {
          reportType: "finding",
          investigation: `${mcsSample} M/C/S`,
          sample: mcsSample,
          finding: [
            [urineColor.trim() && `Colour: ${urineColor}`, urineAppearance.trim() && `Appearance: ${urineAppearance}`].filter(Boolean).join(" · "),
            ...urineMicro.filter((r) => r.result.trim()).map((r) => `${r.description}: ${r.result}`),
            urineCulture,
          ].filter(Boolean).join("\n"),
          patient: patientPayload,
          meta: metaPayload,
        };
      } else {
        body = {
          reportType: "table",
          investigation: resolvedInvestigation,
          sample,
          rows: rows.filter((r) => r.parameter && r.result),
          patient: patientPayload,
          meta: metaPayload,
        };
      }

      const blob = await postForBlob("/api/documents/lab-report", body);
      const url = URL.createObjectURL(blob);
      haptic("medium");
      // If the browser still blocked the tab, keep the form so nothing has to be typed again.
      if (!tab) { setError("The browser blocked the report. Allow pop-ups for this app, then tap Generate again."); return; }
      tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      onClose();
    } catch (e) {
      tab?.close();
      setError(e.message || "Failed to generate report");
    } finally {
      setBusy(false);
    }
  };

  const labelStyle = { fontSize: 12.5, fontWeight: 600, color: MUTE, marginBottom: 4, display: "block" };
  const rowStyle = { display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1.5fr auto", gap: 6, alignItems: "center", marginBottom: 6 };

  return (
    <Sheet title="Lab Report Generator" onClose={onClose}>
      {/* Report type tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {["Finding", "Table", "M/C/S", "Table + Text"].map((t) => (
          <button key={t} onClick={() => handleTypeChange(t)} style={{ flex: 1, border: "none", borderRadius: 10, padding: "9px 4px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: reportType === t ? RED : SURFACE, color: reportType === t ? WHITE : MUTE, boxShadow: reportType === t ? SHADOW_CTA : SHADOW_SOFT }}>
            {t}
          </button>
        ))}
      </div>

      {/* Investigation name */}
      <Field label="Investigation">
        <select value={investigation} onChange={(e) => handleInvestigationChange(e.target.value)} style={{ ...inputStyle }}>
          <option value="">Select…</option>
          {(INVESTIGATION_PRESETS[reportType] || []).map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        {investigation === "Other" && (
          <Input style={{ marginTop: 6 }} value={customInvestigation} onChange={(e) => setCustomInvestigation(e.target.value)} placeholder="Type investigation name" />
        )}
      </Field>

      {reportType !== "M/C/S" && (
        <Field label="Sample">
          <select value={sample} onChange={(e) => setSample(e.target.value)} style={inputStyle}>
            {["BLOOD", "SERUM", "URINE", "STOOL", "SPUTUM", "SWAB", "OTHER"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      )}

      {/* Patient info */}
      <div style={{ background: SURFACE, borderRadius: 16, padding: "12px 14px", marginBottom: 12, boxShadow: SHADOW_SOFT }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: MUTE, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.05em" }}>Patient Info</div>
        <Field label="Full Name"><Input value={patient.name} onChange={(e) => setPatient((p) => ({ ...p, name: e.target.value }))} placeholder="Patient name" /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="Gender">
            <select value={patient.gender} onChange={(e) => setPatient((p) => ({ ...p, gender: e.target.value }))} style={inputStyle}>
              <option value="">Select…</option>
              {["Female", "Male"].map((g) => <option key={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Age"><Input value={patient.age} onChange={(e) => setPatient((p) => ({ ...p, age: e.target.value }))} placeholder="e.g. 34 yrs" /></Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Field label="MRN"><Input value={patient.mrn} onChange={(e) => setPatient((p) => ({ ...p, mrn: e.target.value }))} placeholder="(optional)" /></Field>
          <Field label="Reg No"><Input value={patient.regNo} onChange={(e) => setPatient((p) => ({ ...p, regNo: e.target.value }))} placeholder="(optional)" /></Field>
        </div>
        <Field label="Diagnosis / Complaint"><Input value={patient.diagnosis} onChange={(e) => setPatient((p) => ({ ...p, diagnosis: e.target.value }))} placeholder="e.g. Fever, Routine" /></Field>
      </div>

      {/* Dates */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8, marginBottom: 12 }}>
        <Field label="Reg Date"><Input type="date" value={meta.regDate} onChange={(e) => setMeta((m) => ({ ...m, regDate: e.target.value }))} /></Field>
        <Field label="Report Date"><Input type="date" value={meta.reportDate} onChange={(e) => setMeta((m) => ({ ...m, reportDate: e.target.value }))} /></Field>
      </div>
      <Field label="Referred By"><Input value={meta.referredBy} onChange={(e) => setMeta((m) => ({ ...m, referredBy: e.target.value }))} placeholder="e.g. 2020CH (optional)" /></Field>

      {/* Finding */}
      {reportType === "Finding" && (
        <Field label="Finding / Result">
          <TextArea value={finding} onChange={(e) => setFinding(e.target.value)} placeholder="e.g. Malaria Parasite: Trophozoites of Plasmodium falciparum + seen" style={{ minHeight: 80 }} />
        </Field>
      )}

      {/* M/C/S */}
      {reportType === "M/C/S" && (
        <>
          <Field label="Sample Type">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["URINE", "BLOOD", "SWAB", "HVS", "ENDOCERVICAL"].map((s) => (
                <button key={s} onClick={() => setMcsSample(s)} style={{ border: "none", borderRadius: 10, padding: "7px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", background: mcsSample === s ? RED : SURFACE, color: mcsSample === s ? WHITE : MUTE, boxShadow: mcsSample === s ? SHADOW_CTA : SHADOW_SOFT }}>{s}</button>
              ))}
            </div>
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
            <Field label="Colour"><Input value={urineColor} onChange={(e) => setUrineColor(e.target.value)} /></Field>
            <Field label="Appearance"><Input value={urineAppearance} onChange={(e) => setUrineAppearance(e.target.value)} /></Field>
          </div>
          <div style={{ background: SURFACE, borderRadius: 14, padding: "10px 12px", marginBottom: 10, boxShadow: SHADOW_SOFT }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: MUTE, marginBottom: 8, textTransform: "uppercase" }}>Microscopy</div>
            {urineMicro.map((r, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 6 }}>
                <Input value={r.description} onChange={(e) => updateMicroRow(i, "description", e.target.value)} placeholder="Description" />
                <Input value={r.result} onChange={(e) => updateMicroRow(i, "result", e.target.value)} placeholder="Result" />
              </div>
            ))}
            <button onClick={() => setUrineMicro((p) => [...p, { description: "", result: "" }])} style={{ background: "none", border: `1.5px dashed ${LINE}`, borderRadius: 10, padding: "7px 14px", fontSize: 12.5, color: MUTE, cursor: "pointer", width: "100%", marginTop: 4 }}>+ Add row</button>
          </div>
          <Field label="Culture Result">
            <TextArea value={urineCulture} onChange={(e) => setUrineCulture(e.target.value)} placeholder="Culture result" style={{ minHeight: 70 }} />
            {!urineCulture && <GhostButton color={TEAL} onClick={() => setUrineCulture("Culture yielded no bacteria growth after incubation at 37°C for 24hrs.")}>Use “no growth after 24hrs”</GhostButton>}
          </Field>
        </>
      )}

      {/* Table rows */}
      {reportType === "Table" && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: MUTE, textTransform: "uppercase" }}>Parameters</span>
            <button onClick={addRow} style={{ background: TEAL_TEXT, color: WHITE, border: "none", borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>+ Row</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1.2fr 1fr 1.5fr auto", gap: 4, marginBottom: 4 }}>
            {["Parameter", "Unit", "Result", "Ref Range", ""].map((h, i) => (
              <span key={i} style={{ fontSize: 10.5, fontWeight: 700, color: FAINT, textAlign: i === 4 ? "center" : "left" }}>{h}</span>
            ))}
          </div>
          {rows.map((r, i) => (
            <div key={i} style={rowStyle}>
              <Input value={r.parameter} onChange={(e) => updateRow(i, "parameter", e.target.value)} placeholder="e.g. WBC" />
              <Input value={r.unit} onChange={(e) => updateRow(i, "unit", e.target.value)} placeholder="Unit" />
              <Input value={r.result} onChange={(e) => updateRow(i, "result", e.target.value)} placeholder="Result" />
              <Input value={r.range} onChange={(e) => updateRow(i, "range", e.target.value)} placeholder="4 - 11" />
              <button onClick={() => removeRow(i)} aria-label="Remove row" style={{ background: "none", border: "none", color: RED_TEXT, cursor: "pointer", padding: 4 }}><X size={14} /></button>
            </div>
          ))}
        </div>
      )}

      {reportType === "Table + Text" && <ReportSections sections={sections} setSections={setSections} />}

      <ErrorBanner message={error} />
      <PrimaryButton onClick={generate} disabled={busy}>
        <FileText size={16} /> {busy ? "Generating…" : "Generate PDF Report"}
      </PrimaryButton>
    </Sheet>
  );
}

/* ----------------------------- Medical Report Sheet ----------------------------- */

function MedicalReportSheet({ onClose }) {
  const todayStr = () => todayISO().split("-").reverse().join("/"); // DD/MM/YYYY
  const [patient, setPatient] = useState({ name: "", gender: "", age: "", mrn: "", regNo: "" });
  const [dateStr, setDateStr] = useState(todayStr());
  const [doctorName, setDoctorName] = useState("");
  const [doctorTitle, setDoctorTitle] = useState("Medical Officer");
  const [sections, setSections] = useState([
    { heading: "History", text: "" },
    { heading: "Examination Findings", text: "" },
    { heading: "Diagnosis", text: "" },
    { heading: "Treatment / Recommendation", text: "" },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const updateSection = (i, text) => setSections((prev) => prev.map((s, idx) => idx === i ? { ...s, text } : s));

  const generate = async () => {
    setError("");
    if (!patient.name.trim()) return setError("Patient name is required");
    if (!patient.gender) return setError("Choose the patient's gender");
    if (!doctorName.trim()) return setError("Doctor name is required");
    if (sections.some((s) => !s.text.trim())) return setError("All sections must have content");
    setBusy(true);
    const tab = window.open("", "_blank");
    try {
      const blob = await postForBlob("/api/documents/medical-report", { patient, dateStr, doctorName, doctorTitle, sections });
      const url = URL.createObjectURL(blob);
      if (!tab) return setError("The browser blocked the report. Allow pop-ups for this app, then tap Generate again.");
      tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      tab?.close();
      setError(e.message || "Failed to generate report");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Medical Report" onClose={onClose}>
      <div style={{ fontSize: 12, fontWeight: 600, color: MUTE, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>Patient</div>
      <Field label="Full name"><Input value={patient.name} onChange={(e) => setPatient({ ...patient, name: e.target.value })} placeholder="Patient name" /></Field>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="Gender">
          <select value={patient.gender} onChange={(e) => setPatient({ ...patient, gender: e.target.value })} style={inputStyle}>
            <option value="">Select…</option><option>Female</option><option>Male</option>
          </select>
        </Field>
        <Field label="Age"><Input value={patient.age} onChange={(e) => setPatient({ ...patient, age: e.target.value })} placeholder="e.g. 34 years" /></Field>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Field label="MRN"><Input value={patient.mrn} onChange={(e) => setPatient({ ...patient, mrn: e.target.value })} placeholder="Optional" /></Field>
        <Field label="Reg No"><Input value={patient.regNo} onChange={(e) => setPatient({ ...patient, regNo: e.target.value })} placeholder="Optional" /></Field>
      </div>
      <Field label="Report date"><Input value={dateStr} onChange={(e) => setDateStr(e.target.value)} placeholder="DD/MM/YYYY" /></Field>

      <div style={{ fontSize: 12, fontWeight: 600, color: MUTE, margin: "14px 0 10px", textTransform: "uppercase", letterSpacing: 0.5 }}>Clinical Content</div>
      {sections.map((s, i) => (
        <Field key={s.heading} label={s.heading}>
          <TextArea value={s.text} onChange={(e) => updateSection(i, e.target.value)} placeholder={`Enter ${s.heading.toLowerCase()}…`} style={{ minHeight: 80 }} />
        </Field>
      ))}

      <div style={{ fontSize: 12, fontWeight: 600, color: MUTE, margin: "14px 0 10px", textTransform: "uppercase", letterSpacing: 0.5 }}>Doctor</div>
      <Field label="Name"><Input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. " /></Field>
      <Field label="Title"><Input value={doctorTitle} onChange={(e) => setDoctorTitle(e.target.value)} placeholder="Medical Officer" /></Field>

      <ErrorBanner message={error} />
      <PrimaryButton onClick={generate} disabled={busy}>
        <ScrollText size={16} /> {busy ? "Generating…" : "Generate PDF Report"}
      </PrimaryButton>
    </Sheet>
  );
}

/* ----------------------------- Report ----------------------------- */

function Report({ currentUser, ready, active }) {
  const seesTotals = isAdminTier(currentUser.role);
  const [periodType, setPeriodType] = useState("week");
  const [offset, setOffset] = useState(0);
  const { summary, refresh } = useSummary(periodType, offset, ready);
  useEffect(() => { if (active) refresh(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  const periodCount = periodType === "month" ? 12 : periodType === "year" ? 5 : 8;
  const options = Array.from({ length: periodCount }, (_, i) => i);

  const shortLabel = (i) => {
    if (periodType === "week") return i === 0 ? "This week" : i === 1 ? "Last week" : `${i} weeks ago`;
    if (periodType === "month") return i === 0 ? "This month" : i === 1 ? "Last month" : `${i} months ago`;
    if (periodType === "year") return i === 0 ? "This year" : i === 1 ? "Last year" : `${i} years ago`;
    return i === 0 ? "This quarter" : `${i} quarters ago`;
  };

  if (!summary) {
    return (
      <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
        <TopBar title="Report" subtitle="Loading..." />
        <div role="status" aria-label="Loading" style={{ marginTop: 14 }}><SkeletonList /></div>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Report" subtitle={summary.label} />
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        {["week", "month", "quarter", "year"].map((p) => (
          <button key={p} onClick={() => { setPeriodType(p); setOffset(0); }} style={{ flex: 1, border: "none", borderRadius: 10, padding: "9px 4px", fontSize: 12, fontWeight: 700, cursor: "pointer", boxShadow: SHADOW_CHIP, background: periodType === p ? RED : SURFACE, color: periodType === p ? WHITE : MUTE, textTransform: "capitalize" }}>{p}ly</button>
        ))}
      </div>
      <div style={{ marginBottom: 14 }}>
        <select value={offset} onChange={(e) => setOffset(Number(e.target.value))} style={inputStyle}>
          {options.map((i) => <option key={i} value={i}>{shortLabel(i)}</option>)}
        </select>
      </div>

      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}><CalendarDays size={16} color={RED} /><div style={{ fontWeight: 700, fontSize: 14, color: RED_TEXT }}>Summary</div></div>
        {seesTotals ? <Row label="Total revenue" value={fmtNaira(summary.revenue)} color={TEAL} /> : <LockedRow label="Total revenue" />}
        <Row label="Total expenditure" value={fmtNaira(summary.expenditure)} color={RED} />
        {seesTotals ? <Row label="Net position" value={fmtNaira(summary.netPosition)} color={summary.netPosition >= 0 ? TEAL : RED} bold /> : <LockedRow label="Net position" />}
        <Row label="New patient folders" value={summary.newPatients} />
        <Row label="Items needing reorder" value={summary.lowStockItems.length} color={summary.lowStockItems.length ? RED : undefined} />
        <Row label="Items expiring/expired" value={summary.expiringItems.length} color={summary.expiringItems.length ? RED : undefined} />
        <Row label="Cash reconciliations logged" value={summary.reconciliationsCount} />
        {seesTotals && summary.reconciliationsCount > 0 && <Row label="Total cash variance" value={fmtNaira(summary.totalVariance)} color={Number(summary.totalVariance) === 0 ? TEAL : RED} />}
      </Card>

      {seesTotals && summary.revenueByCategory && summary.revenueByCategory.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: TEAL_TEXT, marginBottom: 8 }}>Revenue breakdown</div>
          {summary.revenueByCategory.map((r) => <Row key={r.cat} label={r.cat} value={fmtNaira(r.total)} />)}
        </Card>
      )}
      {!seesTotals && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: TEAL_TEXT, marginBottom: 8 }}>Revenue breakdown</div>
          <LockedRow label="Visible to Admin only" />
        </Card>
      )}

      {summary.expenseByCategory.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: RED_TEXT, marginBottom: 8 }}>Expenditure breakdown</div>
          {summary.expenseByCategory.map((r) => <Row key={r.cat} label={r.cat} value={fmtNaira(r.total)} />)}
        </Card>
      )}

      <div style={{ textAlign: "center", fontSize: 11.5, color: FAINT, marginTop: 4 }}>Generated on {fmtDate(todayISO())} · Clinigram Facility Manager</div>
    </div>
  );
}

// What Admins and Super Admins get in place of Report.
function ExecutiveReports({ ready, transactions, active }) {
  const [periodType, setPeriodType] = useState("week");
  const [offset, setOffset] = useState(0);
  const { summary, refresh } = useSummary(periodType, offset, ready);
  useEffect(() => { if (active) refresh(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // While a newly picked period loads, `summary` still holds the previous one.
  const current = summary && summary.period === periodType && summary.offset === offset;
  const periodCount = periodType === "month" ? 12 : periodType === "year" ? 5 : 8;
  const options = Array.from({ length: periodCount }, (_, i) => i);

  const shortLabel = (i) => {
    if (periodType === "week") return i === 0 ? "This week" : i === 1 ? "Last week" : `${i} weeks ago`;
    if (periodType === "month") return i === 0 ? "This month" : i === 1 ? "Last month" : `${i} months ago`;
    if (periodType === "year") return i === 0 ? "This year" : i === 1 ? "Last year" : `${i} years ago`;
    return i === 0 ? "This quarter" : `${i} quarters ago`;
  };

  if (!summary) {
    return (
      <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
        <TopBar title="Executive Reports" subtitle="Loading..." />
        <div role="status" aria-label="Loading" style={{ marginTop: 14 }}><SkeletonList /></div>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Executive Reports" subtitle={summary.label} />
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        {["week", "month", "quarter", "year"].map((p) => (
          <button key={p} onClick={() => { setPeriodType(p); setOffset(0); }} style={{ flex: 1, border: "none", borderRadius: 10, padding: "9px 4px", fontSize: 12, fontWeight: 700, cursor: "pointer", boxShadow: SHADOW_CHIP, background: periodType === p ? RED : SURFACE, color: periodType === p ? WHITE : MUTE, textTransform: "capitalize" }}>{p}ly</button>
        ))}
      </div>
      <div style={{ marginBottom: 14 }}>
        <select value={offset} onChange={(e) => setOffset(Number(e.target.value))} style={inputStyle}>
          {options.map((i) => <option key={i} value={i}>{shortLabel(i)}</option>)}
        </select>
      </div>

      {current ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 14 }}>
          <MoneyHead label={summary.label} revenue={summary.revenue} expenditure={summary.expenditure} expenseByCategory={summary.expenseByCategory} />
          <MoneyBreakdown key={`${periodType}-${offset}`} summary={summary} type={periodType} offset={offset} transactions={transactions} today={todayISO()} />
        </div>
      ) : <div role="status" aria-label="Loading" style={{ marginBottom: 14 }}><SkeletonList count={1} /></div>}

      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}><CalendarDays size={16} color={RED} /><div style={{ fontWeight: 700, fontSize: 14, color: RED_TEXT }}>Summary</div></div>
        <Row label="New patient folders" value={summary.newPatients} />
        <Row label="Items needing reorder" value={summary.lowStockItems.length} color={summary.lowStockItems.length ? RED : undefined} />
        <Row label="Items expiring/expired" value={summary.expiringItems.length} color={summary.expiringItems.length ? RED : undefined} />
        <Row label="Cash reconciliations logged" value={summary.reconciliationsCount} />
        {summary.reconciliationsCount > 0 && <Row label="Total cash variance" value={fmtNaira(summary.totalVariance)} color={Number(summary.totalVariance) === 0 ? TEAL : RED} />}
      </Card>

      <div style={{ textAlign: "center", fontSize: 11.5, color: FAINT, marginTop: 4 }}>Generated on {fmtDate(todayISO())} · Clinigram Facility Manager</div>
    </div>
  );
}

/* ----------------------------- App ----------------------------- */

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [showSettings, setShowSettings] = useState(false);

  // Scroll each tab to top when switching so users never land mid-scroll
  useEffect(() => {
    const fm = document.querySelector(".fm-main");
    if (!fm) return;
    fm.querySelectorAll(":scope > div:not(.fm-bottom-nav)").forEach((el) => {
      if (!el.hidden) el.scrollTop = 0;
    });
  }, [tab]);

  // Native-app feel hooks
  useEdgeSwipeGuard();
  useThemeColor("#e2eeee");
  const [currentUser, setCurrentUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // The server refused this sign-in (account deactivated or deleted, or session expired):
  // go back to the sign-in list and say why. Declared before the resume effect so it hears that too.
  const [signedOutNotice, setSignedOutNotice] = useState("");
  useEffect(() => {
    const onSignedOut = (e) => {
      forgetSignedInData();
      setSignedOutNotice(e.detail || "You've been signed out.");
      setCurrentUser(null); setTab("dashboard"); setShowSettings(false);
    };
    window.addEventListener("fm:signed-out", onSignedOut);
    return () => window.removeEventListener("fm:signed-out", onSignedOut);
  }, []);

  // A screen nobody is touching sends nothing, so ask now and then whether this sign-in still stands.
  useEffect(() => {
    if (!currentUser?.id) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      checkSignIn().then((me) => {
        if (typeof me?.is_matron !== "boolean") return;
        setCurrentUser((prev) => {
          if (!prev || prev.id !== me.id) return prev;
          if (!!prev.is_matron === me.is_matron && !!prev.can_generate_results === !!me.can_generate_results) return prev;
          return { ...prev, is_matron: me.is_matron, can_generate_results: !!me.can_generate_results };
        });
      }).catch(() => { /* offline: try later */ });
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [currentUser?.id]);

  // Resume session if a token is already stored. If the server can't be reached, stay signed in and
  // keep trying; only a real refusal sends someone back to the sign-in list.
  const [resumeFailed, setResumeFailed] = useState(false);
  const resume = useCallback(async () => {
    if (!getToken()) { setResumeFailed(false); setCheckingSession(false); return; }
    try {
      const me = await checkSignIn();
      setResumeFailed(false);
      if (getToken()) setCurrentUser(me);
    } catch (e) {
      if (e.status === 401) { setToken(null); setResumeFailed(false); }
      else setResumeFailed(true);
    } finally {
      setCheckingSession(false);
    }
  }, []);
  useEffect(() => { resume(); }, [resume]);
  useEffect(() => {
    if (!resumeFailed) return undefined;
    const timer = setInterval(resume, 5000);
    window.addEventListener("online", resume);
    return () => { clearInterval(timer); window.removeEventListener("online", resume); };
  }, [resumeFailed, resume]);

  useEffect(() => { bindSession(currentUser?.id); }, [currentUser?.id]);
  useEffect(() => watchOtherTabs(), []);

  const ready = !!currentUser;

  const inventoryCol = useApiCollection("/api/inventory", { enabled: ready });
  const transactionsCol = useApiCollection("/api/transactions", { enabled: ready });
  const patientsCol = useApiCollection("/api/patients", { enabled: ready });
  const familiesCol = useApiCollection("/api/families", { enabled: ready });
  const restocksCol = useApiCollection("/api/restocks", { enabled: ready });
  const servicesCol = useApiCollection("/api/services", { enabled: ready });
  const visitsCol = useApiCollection("/api/visits", { enabled: ready });
  const reconciliationsCol = useApiCollection("/api/reconciliations", { enabled: ready });
  const auditCol = useApiCollection("/api/audit-log", { enabled: ready && isAdminTier(currentUser?.role) });
  const staffEndpoint = !currentUser ? "/api/staff"
    : currentUser.role === "Super Admin" ? "/api/staff"
    : `/api/staff?location_id=${currentUser.location_id}`;
  const staffCol = useApiCollection(staffEndpoint, { enabled: ready });
  const locationsCol = useApiCollection("/api/locations", { enabled: ready });
  const rosterEndpoint = !currentUser || currentUser.role === "Super Admin"
    ? "/api/staff-roster"
    : `/api/staff-roster?location_id=${currentUser.location_id}`;
  const rosterCol = useApiCollection(rosterEndpoint, { enabled: ready });

  const { summary: weekSummary, refresh: refreshSummary } = useSummary("week", 0, ready);
  const waiting = useWaitingRoom(currentUser);

  const refreshAllAfterMutation = () => {
    inventoryCol.refresh(); transactionsCol.refresh(); reconciliationsCol.refresh(); refreshSummary();
  };

  // Money entered on other phones: fetch it on opening Home or Finance, and keep it fresh there.
  const refreshMoney = useRef(() => {});
  refreshMoney.current = () => { transactionsCol.refresh(); reconciliationsCol.refresh(); refreshSummary(); };
  useEffect(() => {
    if (!ready || !["dashboard", "finance", "report"].includes(tab)) return undefined;
    const update = () => { if (document.visibilityState === "visible") refreshMoney.current(); };
    update();
    const timer = setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [ready, tab]);

  // Pull-to-refresh: fires refreshAllAfterMutation when user drags down from top
  const { pull, refreshing } = usePullToRefresh(refreshAllAfterMutation);

  const wipeAll = async (pin) => {
    await api.post("/api/admin/wipe", { pin });
    inventoryCol.refresh(); transactionsCol.refresh(); patientsCol.refresh();
    restocksCol.refresh(); reconciliationsCol.refresh();
    visitsCol.refresh(); auditCol.refresh(); refreshSummary();
  };

  const handleLogin = (user) => { presenceMemory.clear(); setSignedOutNotice(""); setCurrentUser(user); };
  // reason is "left_building", "app_closed" or "no_location" for an automatic sign-out (a button press passes its click event).
  const handleLogout = useCallback(async (reason, secondsAgo) => {
    const automatic = ["left_building", "app_closed", "no_location"].includes(reason);
    try { await api.post("/api/auth/logout", automatic ? { reason, secondsAgo } : {}); } catch { /* best-effort */ }
    setToken(null); forgetSignedInData(); setCurrentUser(null); setTab("dashboard"); setShowSettings(false);
    if (automatic) setSignedOutNotice(reason === "no_location" ? "You were signed out because your location could not be read. Turn location on to sign in." : "You were signed out because you left the clinic.");
  }, []);

  // Tells the server the app is still here (see /api/auth/here). Runs in a background tab too.
  useEffect(() => {
    if (!currentUser?.id || currentUser.role === "Super Admin") return undefined;
    const ping = () => { api.post("/api/auth/here", {}).catch(() => {}); };
    const onShow = () => { if (!document.hidden) ping(); };
    ping();
    const timer = setInterval(ping, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [currentUser?.id, currentUser?.role]);

  const { countdown: geofenceCountdown, locationOff } = useClinicPresence(currentUser, locationsCol, handleLogout);
  const showPresenceBar = geofenceCountdown !== null || locationOff;
  const isDesktop = useIsDesktop();

  if (resumeFailed && !currentUser) {
    return <Shell><ConnectionError onRetry={resume} /></Shell>;
  }
  if (checkingSession) {
    return <Shell><BrandLoader label="Opening Clinigram" /></Shell>;
  }

  if (!currentUser) {
    return (
      <Shell>
        {signedOutNotice && (
          <div role="alert" onClick={() => setSignedOutNotice("")} style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 10px)", left: 16, right: 16, maxWidth: 420, margin: "0 auto", zIndex: 1000, background: "#edf6f6", color: INK, borderRadius: 12, padding: "11px 14px", fontSize: 13, fontWeight: 600, textAlign: "center", boxShadow: "0 8px 24px rgba(0,0,0,0.25)" }}>{signedOutNotice}</div>
        )}
        <AuthGate onLogin={handleLogin} />
      </Shell>
    );
  }

  return (
    <>
    <AppSplash />
    <Shell>
      <style>{`
        @keyframes slideUp { from { transform: translateY(24px); opacity: 0.4; } to { transform: translateY(0); opacity: 1; } }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        * { box-sizing: border-box; }
        /* manipulation: fast-tap, no double-tap-zoom, no long-press scroll — overrides the global body rule for specific interactive elements */
        button, a, [role="button"] { touch-action: manipulation; }
        ::selection { background: ${TEAL}33; }
        input:focus, select:focus, textarea:focus {
          border-color: ${TEAL} !important;
          box-shadow: 0 0 0 2px ${TEAL}40 !important;
          outline: none !important;
        }
        @media print {
          #receipt-print-area { display: none; }
          body * { visibility: hidden; }
          #receipt-print-area, #receipt-print-area * { visibility: visible !important; display: block; }
          #receipt-print-area { position: absolute; top: 0; left: 0; width: 100%; }
          .app-no-print { display: none !important; }
        }
        /* ── App shell: nothing ever overflows the page ─────────────── */
        .fm-app-layout { display: flex; height: 100dvh; overflow: hidden; }
        .fm-sidebar { display: none !important; }

        /* Main column: fixed height, stacks header + scroll area */
        .fm-main {
          flex: 1; min-width: 0;
          display: flex; flex-direction: column;
          height: 100dvh; overflow: hidden;
          max-width: 560px; margin: 0 auto;
        }

        /* Each visible tab is its own independent scroll viewport */
        .fm-main > div:not([hidden]):not(.fm-bottom-nav) {
          flex: 1;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-y: contain;
          padding-bottom: calc(6rem + env(safe-area-inset-bottom, 0px));
        }

        /* Sticky header — pins to top of its scroll viewport */
        .fm-topbar {
          position: sticky; top: 0; z-index: 10;
          background: #f2f4f8;
          box-shadow: 0 2px 0 rgba(26,26,46,0.06), 0 6px 20px -8px rgba(26,26,46,0.14);
          /* Break out of the screen's 16px horizontal padding so TopBar is full-width */
          margin-left: -16px;
          margin-right: -16px;
          /* Push content below the phone status bar (inline style sets h/v padding;
             this adds the safe-area on top via padding-top override) */
          padding-top: calc(10px + env(safe-area-inset-top, 0px)) !important;
        }

        .fm-bottom-nav { display: block; }
        /* When a modal sheet is open, hide the bottom nav + FAB so they never
           cover the sheet's own buttons. iOS paints the fixed nav/FAB over the
           fixed sheet (quirk of position:fixed inside a -webkit-overflow-scrolling
           container), and behind the backdrop they're non-interactive anyway. */
        body:has([data-fm-modal]) .fm-bottom-nav,
        body:has([data-fm-modal]) .fm-fab { display: none !important; }
        /* FAB sits above the pill nav */
        .fm-fab { bottom: calc(92px + env(safe-area-inset-bottom, 0px)) !important; }
        /* Sheet: full-width drawer on phone */
        .fm-sheet { width: 100% !important; max-width: 100% !important; }
        /* Pop-up panel heights. "dvh" is the part of a phone screen really visible; plain "vh"
           ignores the browser's bars and can push the top of a panel off screen (the first line of
           each is for older browsers). The 64px keeps the top, with its Close button, below the
           phone's status bar and the location warning strip. */
        .fm-sheet { max-height: 88vh; max-height: min(88dvh, calc(100dvh - env(safe-area-inset-top, 0px) - 64px)); }
        .fm-overlay-panel { max-height: 88vh; max-height: calc(100dvh - env(safe-area-inset-top, 0px) - 64px); }

        .fm-desktop-only { display: none; }

        @media (min-width: 768px) {
          .fm-desktop-only { display: block; }
          .fm-app-layout { align-items: stretch; }
          .fm-sidebar { display: flex !important; flex-direction: column !important; }
          .fm-main { max-width: none; width: 100%; margin: 0; padding-left: 8px; }
          .fm-bottom-nav { display: none !important; }
          .fm-topbar { display: none !important; }
          .fm-fab { bottom: 28px !important; right: 28px !important; }
          .fm-sheet { max-width: 560px !important; margin: 0 auto !important; border-radius: 20px !important; }
        }
      `}</style>

      {showPresenceBar && (
        <div role="alert" style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999,
          background: "#7c2222", color: WHITE,
          padding: "10px 16px", display: "flex", alignItems: "center", gap: 10,
          fontSize: 13.5, fontWeight: 600, boxShadow: "0 2px 12px rgba(0,0,0,0.25)",
          animation: "slideUp 0.25s ease",
        }}>
          <AlertTriangle size={17} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>
            {geofenceCountdown === null ? (
              "Location is off. Turn it on, or you will be signed out within 30 minutes."
            ) : geofenceCountdown === 0 ? (
              "Checking your location before signing you out..."
            ) : (
              <>
                You&apos;ve left the clinic vicinity.{" "}
                Logging out in{" "}
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {Math.floor(geofenceCountdown / 60)}:{String(geofenceCountdown % 60).padStart(2, "0")}
                </span>
                {" "}unless you return.
              </>
            )}
          </span>
        </div>
      )}

      <div className="fm-app-layout" style={showPresenceBar ? { paddingTop: 56 } : {}}>
        {isDesktop && <Sidebar
          tab={tab}
          setTab={setTab}
          currentUser={currentUser}
          onSettings={() => setShowSettings(true)}
          onLogout={handleLogout}
          waitingCount={waiting.rows?.length}
        />}

        <div className="fm-main">
          {/* Tabs are mounted once and hidden with CSS — no unmount/remount on tab switch */}
          <div hidden={tab !== "dashboard"}>
            <Dashboard inventoryCol={inventoryCol} servicesCol={servicesCol} visitsCol={visitsCol} patientsCol={patientsCol} transactionsCol={transactionsCol} staffCol={staffCol} rosterCol={rosterCol} locations={locationsCol.data} summary={weekSummary} setTab={setTab} onSettings={() => setShowSettings(true)} currentUser={currentUser} onMutate={refreshAllAfterMutation} showWaitingButton={!isDesktop && canViewClinical(currentUser.role)} waitingCount={waiting.rows?.length} />
          </div>
          {canViewClinical(currentUser.role) && (
            <div hidden={tab !== "waiting"}>
              <WaitingScreen waiting={waiting} inventoryCol={inventoryCol} servicesCol={servicesCol} visitsCol={visitsCol} patientsCol={patientsCol} currentUser={currentUser} onMutate={refreshAllAfterMutation} />
            </div>
          )}
          <div hidden={tab !== "inventory"}>
            <InventoryWithRefresh inventoryCol={inventoryCol} restocksCol={restocksCol} currentUser={currentUser} summary={weekSummary} onMutate={refreshAllAfterMutation} />
          </div>
          <div hidden={tab !== "finance"}>
            <FinanceWithRefresh transactionsCol={transactionsCol} patientsCol={patientsCol} servicesCol={servicesCol} reconciliationsCol={reconciliationsCol} summary={weekSummary} currentUser={currentUser} onMutate={refreshAllAfterMutation} />
          </div>
          <div hidden={tab !== "visits"}>
            <Visits visitsCol={visitsCol} patientsCol={patientsCol} inventoryCol={inventoryCol} servicesCol={servicesCol} onMutate={refreshAllAfterMutation} currentUser={currentUser} />
          </div>
          <div hidden={tab !== "patients"}>
            <Patients patientsCol={patientsCol} familiesCol={familiesCol} currentUser={currentUser} />
          </div>
          <div hidden={tab !== "report"}>
            {isAdminTier(currentUser.role)
              ? <ExecutiveReports transactions={transactionsCol.data} ready={ready} active={tab === "report"} />
              : <Report currentUser={currentUser} ready={ready} active={tab === "report"} />}
          </div>

          <BottomNav tab={tab} setTab={setTab} role={currentUser.role} />
        </div>
      </div>

      <PullToRefresh pull={pull} refreshing={refreshing} />
      <InstallBanner />

      {showSettings && (
        <SettingsSheet
          onClose={() => setShowSettings(false)}
          currentUser={currentUser}
          staffCol={staffCol}
          rosterCol={rosterCol}
          locations={locationsCol.data}
          onLocationsRefresh={locationsCol.refresh}
          servicesCol={servicesCol}
          inventoryCol={inventoryCol}
          auditCol={auditCol}
          onWipe={wipeAll}
          onLogout={handleLogout}
        />
      )}
    </Shell>
    </>
  );
}

// Small wrappers so child mutations also refresh the dashboard/report summary figures.
function InventoryWithRefresh({ onMutate, summary, ...props }) {
  return <Inventory {...props} summary={summary} inventoryCol={{ ...props.inventoryCol, create: wrap(props.inventoryCol.create, onMutate), update: wrap(props.inventoryCol.update, onMutate), remove: wrap(props.inventoryCol.remove, onMutate) }} restocksCol={{ ...props.restocksCol, create: wrap(props.restocksCol.create, onMutate) }} />;
}
function FinanceWithRefresh({ onMutate, ...props }) {
  return <Finance {...props} transactionsCol={{ ...props.transactionsCol, create: wrap(props.transactionsCol.create, onMutate), remove: wrap(props.transactionsCol.remove, onMutate) }} reconciliationsCol={{ ...props.reconciliationsCol, create: wrap(props.reconciliationsCol.create, onMutate) }} />;
}
function wrap(fn, onMutate) {
  return async (...args) => { const r = await fn(...args); onMutate(); return r; };
}
