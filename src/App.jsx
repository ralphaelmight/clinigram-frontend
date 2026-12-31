import React, { useState, useEffect, useRef, useCallback } from "react";
import { LayoutDashboard, Package, Wallet, Users, FileBarChart, Stethoscope, Armchair, Settings, LogOut, ShieldCheck, ChevronRight, CalendarDays, Fingerprint, Lock, ArrowLeft, WifiOff, CalendarClock, TrendingUp, TrendingDown, ScrollText, FileText, Tag, AlertTriangle } from "lucide-react";
import { api, setToken, saveDeviceTrust, getDeviceTrust, setDeviceCode, getToken, checkSignIn, bindSession, watchOtherTabs } from "./api";
import { watchPresence } from "./lib/presence";
import HowToUse from "./components/HowToUse.jsx";
import { presenceMemory, isAdminTier, RED_TEXT, TEAL, SURFACE, FAINT, SHADOW_CARD, SHADOW_SOFT, SHADOW_INSET, RED, WHITE, INK, PAGE_BG, SUBTLE, MUTE, SHADOW_CTA, ClinigramMark, RoleBadge, Avatar, Field, Input, PrimaryButton, SHADOW_ON_RED, SHADOW_CHIP, GhostButton, TextArea, TEAL_TEXT, LINE, todayISO, Card, onDate, fmtDutyTime, minsLate, canEditRoster, canGenerateResults, fmtNaira, TopBar, Stat, canWriteMedicalDocs, Sheet, forgetSignedInData, useApiCollection, useSummary, Shell } from "./ui.jsx";
import { can } from "./utils/roles";
import { haptic } from "./lib/haptics";
import { canViewClinical, WaitingRoom, WaitingConsult, useWaitingRoom } from "./components/Clinical.jsx";
import { purgeOldBioRecords, getBioRecord, prepareBiometric, isBiometricAvailable, enrollBiometric, signInWithBiometric } from "./lib/biometric";
import BrandLoader from "./components/BrandLoader";
import { useEdgeSwipeGuard } from "./hooks/useEdgeSwipeGuard";
import { useThemeColor } from "./hooks/useThemeColor";
import { usePullToRefresh } from "./hooks/usePullToRefresh";
import AppSplash from "./components/AppSplash";
import InstallBanner from "./components/InstallBanner";
import PullToRefresh from "./components/PullToRefresh";
import { patientsChanged } from "./lib/patients";
import { lazyScreen, lazySheet } from "./lazy.jsx";

// Large screens are downloaded when first opened.
const Finance = lazyScreen(() => import("./screens/Finance.jsx"), "Finance");
const Inventory = lazyScreen(() => import("./screens/Inventory.jsx"), "Inventory");
const LabReportSheet = lazySheet(() => import("./screens/LabDocuments.jsx"), "LabReportSheet");
const MedicalReportSheet = lazySheet(() => import("./screens/LabDocuments.jsx"), "MedicalReportSheet");
const Patients = lazyScreen(() => import("./screens/Patients.jsx"), "Patients");
const Report = lazyScreen(() => import("./screens/Reports.jsx"), "Report");
const ExecutiveReports = lazyScreen(() => import("./screens/Reports.jsx"), "ExecutiveReports");
const PublicRosterSheet = lazySheet(() => import("./screens/Roster.jsx"), "PublicRosterSheet");
const PriceListViewSheet = lazySheet(() => import("./screens/Roster.jsx"), "PriceListViewSheet");
const StaffRosterViewSheet = lazySheet(() => import("./screens/Roster.jsx"), "StaffRosterViewSheet");
const ManageRoster = lazyScreen(() => import("./screens/Roster.jsx"), "ManageRoster");
const SettingsSheet = lazySheet(() => import("./screens/Settings.jsx"), "SettingsSheet");
const VisitDetailSheet = lazySheet(() => import("./screens/VisitDetail.jsx"), "VisitDetailSheet");
const Visits = lazyScreen(() => import("./screens/Visits.jsx"), "Visits");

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
// HR has no access to patient records, so no Visits or Patients screens.
const PATIENT_TABS = new Set(["visits", "patients"]);

const navItemsFor = (role) => (isAdminTier(role)
  ? NAV_ITEMS.map((it) => (it.id === "report" ? { ...it, label: "Reports", fullLabel: "Executive Reports" } : it))
  : NAV_ITEMS.filter((it) => !PATIENT_TABS.has(it.id) || can({ role }, "patients.read")));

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
      saveDeviceTrust(r.trust);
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

purgeOldBioRecords();

// Where this device is, for the at-the-clinic check at sign-in. A Super Admin is never checked.
async function signInLocation(user) {
  if (user.role === "Super Admin") return { lat: null, lng: null };
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, maximumAge: 0 })
    );
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch { return { lat: null, lng: null }; }
}

const biometricError = (err) => (err.name === "NotAllowedError" ? "Biometric cancelled" : (err.message || "Biometric failed"));

function UserSelectScreen({ staffList, branch, onPick, onBioLogin }) {
  const active = staffList.filter((u) => u.active);
  const [showRoster, setShowRoster] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [bioUser, setBioUser] = useState(null);
  const [bioError, setBioError] = useState("");

  useEffect(() => {
    for (const u of staffList) if (getBioRecord(u.id)) prepareBiometric(u.id);
  }, [staffList]);

  const handleBioTap = async (u, e) => {
    e.stopPropagation();
    haptic();
    setBioUser(u.id);
    setBioError("");
    try {
      await onBioLogin(u);
    } catch (err) {
      setBioError(biometricError(err));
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
  const signingIn = useRef(false);

  const hasBio = !!getBioRecord(user.id)?.credId;

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable);
    if (getBioRecord(user.id)) prepareBiometric(user.id);
  }, [user.id]);

  const submit = async () => {
    if (signingIn.current) return;
    signingIn.current = true;
    setBusy(true); setError("");
    try {
      const { lat, lng } = await signInLocation(user);
      const r = await api.post("/api/auth/login", { staffId: user.id, pin, lat, lng, trust: getDeviceTrust() });
      setToken(r.token);
      saveDeviceTrust(r.trust);
      if (bioAvailable && !hasBio) {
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
      onSuccess(await signInWithBiometric(user.id, () => signInLocation(user)));
    } catch (err) {
      setError(biometricError(err));
      setBusy(false);
    }
  };

  const doEnroll = async () => {
    try {
      await enrollBiometric(user.id, user.name);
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
            Sign in next time with Face ID or your fingerprint — no PIN needed. Only turn this on for a phone or computer that only you unlock.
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
  const handleBioLogin = async (u) => {
    try {
      onLogin(await signInWithBiometric(u.id, () => signInLocation(u)));
    } catch (e) {
      if (!e.passkeyGone) throw e;
      setPicked(u); // this fingerprint sign-in was cancelled (PIN or role changed): use the PIN
    }
  };

  if (picked) {
    return <PinEntryScreen user={picked} onBack={() => setPicked(null)} onSuccess={onLogin} />;
  }
  return <UserSelectScreen staffList={staffList} branch={branch} onPick={setPicked} onBioLogin={handleBioLogin} />;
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

function Dashboard({ servicesCol, transactionsCol, staffCol, rosterCol, summary, setTab, onSettings, currentUser, showWaitingButton, waitingCount }) {
  const [showLabReport, setShowLabReport] = useState(false);
  const [showMedicalReport, setShowMedicalReport] = useState(false);
  const [showPriceList, setShowPriceList] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [editRoster, setEditRoster] = useState(false);
  const lowStock = summary?.lowStockItems || [];
  const expiring = summary?.expiringItems || [];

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

    </div>
  );
}

function WaitingScreen({ waiting, inventoryCol, servicesCol, visitsCol, currentUser, onMutate }) {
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

  const ready = !!currentUser;

  useEffect(() => { bindSession(currentUser?.id); }, [currentUser?.id]);
  useEffect(() => watchOtherTabs(), []);

  // A screen is built, and its data fetched, the first time it is opened; then it stays.
  const [opened, setOpened] = useState(() => new Set(["dashboard"]));
  const here = showSettings ? [tab, "settings"] : [tab];
  if (here.some((x) => !opened.has(x))) setOpened(new Set([...opened, ...here]));
  useEffect(() => { if (!currentUser) setOpened(new Set(["dashboard"])); }, [currentUser]);
  const need = (...screens) => ready && screens.some((x) => opened.has(x));

  const inventoryCol = useApiCollection("/api/inventory", { enabled: need("inventory", "visits", "waiting", "settings") });
  const transactionsCol = useApiCollection("/api/transactions", { enabled: need("dashboard", "finance", "report") });
  const familiesCol = useApiCollection("/api/families", { enabled: need("patients") });
  const restocksCol = useApiCollection("/api/restocks", { enabled: need("inventory") });
  const servicesCol = useApiCollection("/api/services", { enabled: ready });
  const visitsCol = useApiCollection("/api/visits", { enabled: need("visits", "waiting") });
  const reconciliationsCol = useApiCollection("/api/reconciliations", { enabled: need("finance") });
  const auditCol = useApiCollection("/api/audit-log", { enabled: need("settings") && isAdminTier(currentUser?.role) });
  const staffEndpoint = !currentUser ? "/api/staff"
    : currentUser.role === "Super Admin" ? "/api/staff"
    : `/api/staff?location_id=${currentUser.location_id}`;
  // The roster editor, reached from Home, needs the staff list too.
  const staffCol = useApiCollection(staffEndpoint, { enabled: ready && (opened.has("settings") || canEditRoster(currentUser)) });
  const locationsCol = useApiCollection("/api/locations", { enabled: ready });
  const rosterEndpoint = !currentUser || currentUser.role === "Super Admin"
    ? "/api/staff-roster"
    : `/api/staff-roster?location_id=${currentUser.location_id}`;
  const rosterCol = useApiCollection(rosterEndpoint, { enabled: ready });

  const { summary: weekSummary, refresh: refreshSummary } = useSummary("week", 0, ready);
  const waiting = useWaitingRoom(currentUser);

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

  const refreshAllAfterMutation = () => {
    inventoryCol.refresh(); transactionsCol.refresh(); reconciliationsCol.refresh(); refreshSummary();
  };

  // Pull-to-refresh: fires refreshAllAfterMutation when user drags down from top
  const { pull, refreshing } = usePullToRefresh(refreshAllAfterMutation);

  const wipeAll = async (pin) => {
    await api.post("/api/admin/wipe", { pin });
    inventoryCol.refresh(); transactionsCol.refresh(); patientsChanged();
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
              "Location is off: you will be signed out in 30 minutes."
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
            <Dashboard servicesCol={servicesCol} transactionsCol={transactionsCol} staffCol={staffCol} rosterCol={rosterCol} summary={weekSummary} setTab={setTab} onSettings={() => setShowSettings(true)} currentUser={currentUser} showWaitingButton={!isDesktop && canViewClinical(currentUser.role)} waitingCount={waiting.rows?.length} />
          </div>
          {canViewClinical(currentUser.role) && opened.has("waiting") && (
            <div hidden={tab !== "waiting"}>
              <WaitingScreen waiting={waiting} inventoryCol={inventoryCol} servicesCol={servicesCol} visitsCol={visitsCol} currentUser={currentUser} onMutate={refreshAllAfterMutation} />
            </div>
          )}
          {opened.has("inventory") && (
            <div hidden={tab !== "inventory"}>
              <InventoryWithRefresh inventoryCol={inventoryCol} restocksCol={restocksCol} currentUser={currentUser} summary={weekSummary} onMutate={refreshAllAfterMutation} />
            </div>
          )}
          {opened.has("finance") && (
            <div hidden={tab !== "finance"}>
              <FinanceWithRefresh transactionsCol={transactionsCol} servicesCol={servicesCol} reconciliationsCol={reconciliationsCol} summary={weekSummary} currentUser={currentUser} onMutate={refreshAllAfterMutation} />
            </div>
          )}
          {opened.has("visits") && can(currentUser, "patients.read") && (
            <div hidden={tab !== "visits"}>
              <Visits visitsCol={visitsCol} inventoryCol={inventoryCol} servicesCol={servicesCol} onMutate={refreshAllAfterMutation} currentUser={currentUser} />
            </div>
          )}
          {opened.has("patients") && can(currentUser, "patients.read") && (
            <div hidden={tab !== "patients"}>
              <Patients familiesCol={familiesCol} currentUser={currentUser} />
            </div>
          )}
          {opened.has("report") && (
            <div hidden={tab !== "report"}>
              {isAdminTier(currentUser.role)
                ? <ExecutiveReports transactions={transactionsCol.data} ready={ready} active={tab === "report"} />
                : <Report currentUser={currentUser} ready={ready} active={tab === "report"} />}
            </div>
          )}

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
