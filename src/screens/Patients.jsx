import React, { useState } from "react";
import { Users, Plus, Trash2, ChevronRight, Folder, Save } from "lucide-react";
import { api } from "../api";
import { haptic } from "../lib/haptics";
import { showSaved } from "../lib/tapLock";
import { can } from "../utils/roles";
import { useFolders, usePatientMatches, useRead, patientsChanged } from "../lib/patients";
import { PatientClinicalHistory } from "../components/Clinical.jsx";
import { RED, RED_TEXT, TEAL, TEAL_TEXT, SURFACE, MUTE, FAINT, LINE, SHADOW_CHIP, SHADOW_TRACK, TopBar, Card, SkeletonList, FAB, Sheet, Field, inputStyle, Input, TextArea, PrimaryButton, GhostButton, ErrorBanner, EmptyState, SearchBar, phoneProblem } from "../ui.jsx";

const RELATIONSHIPS = ["Head of family", "Father", "Mother", "Spouse", "Son", "Daughter", "Sibling", "Grandparent", "Other"];

const BLANK_PATIENT = { allergies: "", name: "", hospitalNumber: "", phone: "", note: "", gender: "", age: "", relationship: "" };

const BLANK_FAMILY = { name: "", familyNumber: "", phone: "", note: "" };

// The family's number plus the next unused -01, -02...
const familyTitle = (name) => (/family\s*$/i.test(name) ? name : `${name} family`);

export function Patients({ familiesCol, currentUser }) {
  const families = familiesCol.data;
  const [view, setView] = useState("patients"); // "patients" | "families"
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(null); // "add" or a patient id
  const [member, setMember] = useState(null); // the folder being edited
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

  const q = query.trim();
  const folders = useFolders(query, view === "families" ? "families" : null);
  const familyById = new Map(families.map((f) => [f.id, f]));
  const family = famSheet && famSheet !== "add" ? familyById.get(famSheet) : null;
  const membersRead = useRead(family ? `/api/patients?familyId=${encodeURIComponent(family.id)}` : null);
  const members = family && membersRead.current && membersRead.data ? membersRead.data : [];
  // The family this patient sheet belongs to: the one being added to, or the member's own.
  const sheetFamily = sheet === "add" ? family : member?.family_id ? familyById.get(member.family_id) : null;
  // After any change to folders, both lists are read again.
  const changed = async () => { patientsChanged(); await familiesCol.refresh(); };

  const openAdd = () => { setForm(BLANK_PATIENT); setMember(null); setError(""); setSheet("add"); };
  const openAddMember = async () => {
    setForm({ ...BLANK_PATIENT, phone: family.phone || "" }); setMember(null); setError(""); setSheet("add");
    try {
      const { number } = await api.get(`/api/families/${family.id}/next-number`);
      setForm((f) => (f.hospitalNumber ? f : { ...f, hospitalNumber: number }));
    } catch { /* left blank: the server numbers it */ }
  };
  const openEdit = (p) => { setForm({ allergies: p.allergies || "", name: p.name, hospitalNumber: p.hospital_number, phone: p.phone, note: p.note, gender: p.gender || "", age: p.age || "", relationship: p.relationship || "" }); setMember(p); setError(""); setSheet(p.id); };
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
        const r = await api.post("/api/patients", sheetFamily ? { ...details, familyId: sheetFamily.id, relationship } : details);
        showSaved(r.hospitalNumber ? `Saved. Folder number: ${r.hospitalNumber}` : undefined);
        changed();
      } else {
        const r = await api.put(`/api/patients/${sheet}`, details);
        if (sheetFamily && relationship !== (member.relationship || "")) {
          await api.put(`/api/patients/${sheet}/family`, { familyId: sheetFamily.id, relationship });
        }
        changed();
        // Confirm the edit was recorded in the audit trail, naming what changed.
        showSaved(r?.changed?.length ? `Saved & logged: changed ${r.changed.join(", ")}` : "Saved & logged to the audit trail");
      }
      setSheet(null);
    });
  };
  const removeIt = async (id) => {
    if (!window.confirm(`Remove ${member?.name || "this patient"}'s folder? This can't be undone.`)) return;
    try { await api.del(`/api/patients/${id}`); setSheet(null); changed(); } catch (e) { setError(e.message); }
  };
  const canWrite = can(currentUser, "patients.write");
  const canAllergies = can(currentUser, "allergies.edit");
  const canDelete = can(currentUser, "patients.delete");
  // Numbers that two unrelated folders share, so someone can sort them out.
  const sharesNumber = (p) => !!p.shared_number;

  const saveFamilyDetails = async () => {
    if (!famForm.name.trim() || (famSheet !== "add" && !famForm.familyNumber.trim())) { setError(famSheet === "add" ? "Enter the family name." : "Family name and folder number are required."); return; }
    const pErr = famForm.phone ? phoneProblem(famForm.phone) : "";
    if (pErr) { setError(pErr); return; }
    await attempt(async () => {
      if (famSheet === "add" && convertFrom) {
        const { familyId } = await api.post(`/api/patients/${convertFrom.id}/make-family`, famForm);
        await changed();
        setConvertFrom(null); setView("families"); openFamily(familyId);
        showSaved("Family folder created");
      } else if (famSheet === "add") {
        const r = await familiesCol.create(famForm);
        setFamSheet(r.id); // stay here, ready to add the members
        patientsChanged();
        if (r.familyNumber) showSaved(`Saved. Folder number: ${r.familyNumber}`);
      } else {
        await familiesCol.update(famSheet, famForm);
        patientsChanged();
        setEditingFamily(false);
      }
    });
  };
  const setMembership = (patientId, familyId) => attempt(async () => {
    await api.put(`/api/patients/${patientId}/family`, { familyId });
    await changed();
    setPicking(false); setPickQuery(""); setSheet(null);
  });
  const deleteFamily = () => attempt(async () => {
    await familiesCol.remove(famSheet);
    patientsChanged();
    setFamSheet(null);
  });

  // The family registration form, filled in from this patient's folder for checking and editing.
  const startConvert = () => {
    setFamForm({ name: member.name.trim().split(/\s+/).pop(), familyNumber: member.hospital_number, phone: member.phone || "", note: member.note || "" });
    setConvertFrom(member);
    setSheet(null);
    openFamily("add");
  };

  const { matches: pickMatches, searching: pickSearching } = usePatientMatches(picking ? pickQuery : "", { standalone: true, limit: 8 });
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
    const matched = f.matched || [];
    return row(f.id, () => openFamily(f.id),
      <div style={{ width: 36, height: 36, borderRadius: 12, background: `${TEAL}1a`, color: TEAL_TEXT, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Folder size={18} /></div>,
      familyTitle(f.name), `No: ${f.family_number} · ${count(f.member_count || 0)}${matched.length ? ` · ${matched.join(", ")}` : ""}`);
  };

  return (
    <div style={{ padding: "0 16px calc(160px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Patient Folders" subtitle={folders.counts ? `${folders.counts.patients} patients · ${folders.counts.families} family folder${folders.counts.families === 1 ? "" : "s"}` : "Loading..."}>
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
          folders.rows.length === 0 ? (
            <EmptyState col={folders.col} icon={<Users size={40} />} text={q ? "No matching patient" : "No patient folders yet"} sub={q ? "Check the spelling or try the hospital number" : "Tap + Add folder to register a patient"} />
          ) : (
            folders.rows.map(({ patient: p, family: f }) => f ? familyRow(f) : row(p.id, () => openEdit(p), initial(p.name), p.name,
              <>HN: {p.hospital_number}{sharesNumber(p) && <b style={{ color: RED_TEXT }}> · number shared with another folder</b>}{p.allergies && <b style={{ color: RED_TEXT }}> · Allergies</b>}</>))
          )
        ) : folders.rows.length === 0 ? (
          <EmptyState col={folders.col} icon={<Users size={40} />} text={q ? "No matching family" : "No family folders yet"} sub={q ? "Check the spelling or try the folder number" : "Tap + Add family to create one"} />
        ) : (
          folders.rows.map(({ family: f }) => f && familyRow(f))
        )}
        {folders.more && <GhostButton color={MUTE} onClick={folders.more}>Show more ({folders.total - folders.rows.length} left)</GhostButton>}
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
              {membersRead.error && <ErrorBanner message={membersRead.error} />}
              {!membersRead.current && <SkeletonList count={1} />}
              {membersRead.current && !membersRead.error && members.length === 0 && <div style={{ fontSize: 13, color: FAINT, marginBottom: 10 }}>No members yet. Each member you add gets their own folder inside this one.</div>}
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
                  {pickQuery.trim() && !pickSearching && pickMatches.length === 0 && <div style={{ fontSize: 11.5, color: FAINT, marginTop: 5 }}>No match among patients who aren't already in a family.</div>}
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
