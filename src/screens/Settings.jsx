import React, { useState, useEffect, useCallback } from "react";
import { Trash2, ChevronRight, Save, UserPlus, Power, RotateCcw, Plus, Tag, X, LayoutDashboard, CalendarDays, ShieldCheck, Download, ScrollText, Eraser, KeyRound, LogOut, UserCog, FileText, Type, Contrast, Fingerprint } from "lucide-react";
import { ROLE_OPTIONS, Input, Select, RED, TEAL, MUTE, RED_TEXT, TEAL_TEXT, FAINT, LINE, isAdminTier, SkeletonList, Field, inputStyle, PrimaryButton, GhostButton, CLINICAL_ROLES, Sheet, ToggleRow, ErrorBanner, RoleBadge, Avatar, MatronBadge, INK, SERVICE_CATEGORIES, fmtNaira, EmptyState, canEditRoster, todayISO, Card, TextArea, fmtDateTime, useMore, SearchBar } from "../ui.jsx";
import HowToUse from "../components/HowToUse.jsx";
import { api, getToken, noteSignedOut, getDeviceCode, setDeviceCode, setToken } from "../api";
import { TapButton, showSaved } from "../lib/tapLock";
import { getBioRecord, removeBioEnrollment } from "../lib/biometric";
import { getA11y, setA11y, applyA11y } from "../utils/a11y.js";
import { ManageRoster } from "../screens/Roster.jsx";

/* ----------------------------- Auth ----------------------------- */

function RoleSelect({ value, customValue, onChange, onCustomChange }) {
  return (
    <>
      <Select value={value} onChange={(e) => onChange(e.target.value)} options={ROLE_OPTIONS} />
      {value === "Other" && <Input style={{ marginTop: 8 }} value={customValue} onChange={(e) => onCustomChange(e.target.value)} placeholder="Type role title" />}
    </>
  );
}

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

export function SettingsSheet({ onClose, currentUser, staffCol, rosterCol, locations, onLocationsRefresh, servicesCol, inventoryCol, auditCol, onWipe, onLogout }) {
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

  const [bioOn, setBioOn] = useState(() => !!getBioRecord(currentUser.id));
  const turnOffBio = async () => {
    const { credId } = getBioRecord(currentUser.id) || {};
    if (!window.confirm("Turn off fingerprint / Face ID sign-in for your account on this device?")) return;
    try { if (credId) await api.del(`/api/auth/passkey/${encodeURIComponent(credId)}`); }
    catch (e) { window.alert(e.message); return; }
    removeBioEnrollment(currentUser.id); setBioOn(false);
  };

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
      removeBioEnrollment(currentUser.id); // and any fingerprint sign-in, which was tied to the old PIN
      setView("main"); setOldPin(""); setNewPin(""); setNewPin2(""); setPinError("");
    } catch (e) { setPinError(e.message); }
  };

  if (view === "howto") {
    return (
      <Sheet title="How to use CFM" onClose={onClose} onBack={() => setView("main")}>
        <HowToUse />
      </Sheet>
    );
  }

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
      <SettingsRow icon={<KeyRound size={16} color={RED} />} label="Change my PIN" onClick={() => setView("pin")} />
      {isAdmin && <SettingsRow icon={<UserCog size={16} color={TEAL} />} label="Manage staff accounts" onClick={() => setView("manageUsers")} />}
      {isAdmin && <SettingsRow icon={<Tag size={16} color={TEAL} />} label="Manage price list" onClick={() => setView("manageServices")} />}
      {(isAdmin || currentUser.role === "Lab Scientist") && <SettingsRow icon={<FileText size={16} color={TEAL} />} label="Report signatory" onClick={() => setView("reportSignature")} />}
      {canEditRoster(currentUser) && <SettingsRow icon={<CalendarDays size={16} color={TEAL} />} label="Manage duty roster" onClick={() => setView("manageRoster")} />}
      {currentUser.role === "Super Admin" && <SettingsRow icon={<LayoutDashboard size={16} color={TEAL} />} label="Manage branches" onClick={() => setView("manageBranches")} />}
      {bioOn && <SettingsRow icon={<Fingerprint size={16} color={RED} />} label="Turn off fingerprint sign-in here" onClick={turnOffBio} />}
      <SettingsRow icon={<FileText size={16} color={TEAL} />} label="How to use CFM" onClick={() => setView("howto")} />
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
