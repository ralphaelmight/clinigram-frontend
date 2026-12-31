import React, { useState, useEffect } from "react";
import { X, Stethoscope, ChevronRight } from "lucide-react";
import { api } from "../api";
import { usePatientMatches, patientsChanged } from "../lib/patients";
import { RED, RED_TEXT, MUTE, FAINT, LINE, Sheet, Field, inputStyle, Input, PrimaryButton, Avatar, cleanPhone, phoneProblem, TEAL_TEXT, SURFACE, SHADOW_CHIP, SHADOW_TRACK, fmtNaira, fmtDate, TopBar, Card, FAB, useMore, EmptyState, SearchBar } from "../ui.jsx";
import { can } from "../utils/roles";
import { VisitDetailSheet } from "../screens/VisitDetail.jsx";

/* ----------------------------- Visits ----------------------------- */

function OpenVisitSheet({ visitsCol, onClose, onOpened }) {
  const [mode, setMode] = useState("registered"); // "registered" | "walkin" | "register"
  const [patientQuery, setPatientQuery] = useState("");
  const [patient, setPatient] = useState(null);
  const [walkinName, setWalkinName] = useState("");
  const [regForm, setRegForm] = useState({ name: "", hospitalNumber: "", phone: "", gender: "", age: "", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const { matches: matchedPatients, searching } = usePatientMatches(patientQuery);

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
        const newPatient = await api.post("/api/patients", { ...regForm, phone: cleanPhone(regForm.phone) });
        patientsChanged();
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
              {matchedPatients.length === 0 && patientQuery && !searching && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 5 }}>No match — use Walk-in or Register new.</div>}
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

export function Visits({ visitsCol, inventoryCol, servicesCol, onMutate, currentUser }) {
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
  // A search looks through every visit, whichever list is showing: the ones already here at once,
  // then whatever the server finds further back.
  const [found, setFound] = useState({ q: "", rows: [] });
  useEffect(() => {
    if (!q) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      api.get(`/api/visits?q=${encodeURIComponent(q)}`).then((rows) => { if (live) setFound({ q, rows }); }).catch(() => {});
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [q, visits]);
  const filtered = !q
    ? visits.filter(VIEWS.find(([id]) => id === view)[2])
    : found.q === q ? found.rows
    : visits.filter((v) => v.patient_name.toLowerCase().includes(q) || (v.hospital_number || "").toLowerCase().includes(q));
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
          onClose={() => { setActiveVisitId(null); visitsCol.refresh(); }}
          onMutate={() => { visitsCol.refresh(); inventoryCol.refresh(); onMutate(); }}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}
