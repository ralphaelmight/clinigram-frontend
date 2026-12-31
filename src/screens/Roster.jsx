import React, { useState, useEffect, useCallback } from "react";
import { ChevronRight, Tag, ChevronLeft, Users, CalendarClock, RotateCcw, Plus, X } from "lucide-react";
import { RED_TEXT, TEAL_TEXT, MUTE, FAINT, LINE, SERVICE_CATEGORIES, fmtNaira, Sheet, EmptyState, INK, SURFACE, SHADOW_SOFT, RED, WHITE, WEEKDAYS, todayISO, addDays, mondayOf, showDate, weekdayOf, monthStart, onDate, addMonths, sameDayInMonth, SUBTLE, TEAL, RoleBadge, Avatar, MatronBadge, fmtClock, byStart, minsLate, dutyLabel, GhostButton, ErrorBanner, SkeletonList, inputStyle, PrimaryButton } from "../ui.jsx";
import { api } from "../api";
import { TapButton } from "../lib/tapLock";

/* ----------------------------- View-only reference sheets (Price list, Staff roster) ----------------------------- */

// Read-only price list — active services grouped by category. Admins edit prices
// via Settings → Manage price list; this is the at-a-glance view for all staff.
export function PriceListViewSheet({ services = [], onClose }) {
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
export function StaffRosterViewSheet({ rosterCol, onClose, onEdit }) {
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
export function PublicRosterSheet({ branch, onClose }) {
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
export function ManageRoster({ rosterCol, staffCol, currentUser, onClose }) {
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
