import React, { useState, useEffect, useCallback } from "react";
import { Plus, Lock, ScrollText, Eraser, FileText, Banknote } from "lucide-react";
import { api, postForBlob } from "../api";
import { TapButton } from "../lib/tapLock";
import { can } from "../utils/roles";
import { ClinicalSection, AllergyNotice, canViewClinical } from "../components/Clinical.jsx";
import VisitItemActions from "../components/VisitItemActions.jsx";
import { RED, RED_TEXT, TEAL, TEAL_TEXT, WHITE, INK, MUTE, FAINT, LINE, fmtNaira, fmtDate, fmtDateTime, daysUntil, Card, SkeletonList, Sheet, Field, inputStyle, Input, TextArea, PrimaryButton, GhostButton, Row, canWriteMedicalDocs } from "../ui.jsx";

const VISIT_ITEM_TYPES = [
  { id: "service", label: "Service" },
  { id: "medication", label: "Medication" },
  { id: "investigation", label: "Investigation" },
];

export function VisitDetailSheet({ visitId, inventory, services, onClose, onMutate, currentUser }) {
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
      // The server takes the patient's details from the record.
      const blob = await postForBlob("/api/documents/invoice", {
        visitId,
        patient: { name: visit.patient_name, mrn: visit.hospital_number },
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
      const patient = visit.patient_id ? await api.get(`/api/patients/${visit.patient_id}`).catch(() => null) : null;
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

      {(isOpen || Number(visit.outstanding_balance) > 0) && canPay && (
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
              Has the patient paid in full? Visits should be left open if payment is still expected — you won't be able to add charges after closing.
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
