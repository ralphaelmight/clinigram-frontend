import React, { useState, useEffect } from "react";
import { History, Banknote, Wallet, Plus, X, TrendingUp, TrendingDown, Trash2, Pill, Stethoscope, BedDouble, FlaskConical, Receipt, Save, FileText, Activity, Link2 } from "lucide-react";
import { api } from "../api";
import { RED, RED_TEXT, TEAL, TEAL_TEXT, MUTE, FAINT, fmtNaira, fmtDate, Card, Sheet, Field, Input, TextArea, PrimaryButton, GhostButton, ErrorBanner, EmptyState, Row, WHITE, INK, SURFACE, LINE, SHADOW_SOFT, SHADOW_CHIP, REVENUE_CATEGORIES, EXPENSE_CATEGORIES, isAdminTier, todayISO, TopBar, Stat, LockedStat, useMore, inputStyle, Select } from "../ui.jsx";
import { TapButton } from "../lib/tapLock";
import { can } from "../utils/roles";
import { usePatientMatches } from "../lib/patients";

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

export function Finance({ transactionsCol, servicesCol, reconciliationsCol, summary, currentUser }) {
  const isAdmin = isAdminTier(currentUser.role);
  const canSeeDailyRevenue = isAdmin || currentUser.role === "Nurse";
  const { data: transactions, create, remove } = transactionsCol;
  const [filter, setFilter] = useState("all");
  const [sheet, setSheet] = useState(false);
  const [showReconcile, setShowReconcile] = useState(false);
  const [patientQuery, setPatientQuery] = useState("");
  const [linkedPatient, setLinkedPatient] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ type: "revenue", category: "Consultation", amount: "", date: todayISO(), note: "", paymentMethod: "cash" });

  const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  const filtered = filter === "all" ? sorted : sorted.filter((t) => t.type === filter);

  const { matches: matchedPatients } = usePatientMatches(patientQuery);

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

  const todayTx = transactions.filter((t) => t.date === todayISO());
  const todayRevenue = todayTx.filter((t) => t.type === "revenue").reduce((s, t) => s + Number(t.amount), 0);
  const todayExpense = todayTx.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);

  const topBarSubtitle = isAdmin && summary
    ? `Net this week: ${fmtNaira(summary.netPosition)}`
    : canSeeDailyRevenue
    ? `Today's revenue: ${fmtNaira(todayRevenue)} · expenses: ${fmtNaira(todayExpense)}`
    : "Log consultation, procedure & other fees";

  return (
    <div style={{ padding: "0 16px calc(96px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Revenue & Expenditure" subtitle={topBarSubtitle} />
      <div style={{ display: "flex", gap: 10, marginTop: 8, marginBottom: 10 }}>
        {isAdmin
          ? <Stat icon={<TrendingUp size={15} color={TEAL} />} color={TEAL} label="Revenue (wk)" value={fmtNaira(summary?.revenue)} />
          : canSeeDailyRevenue
          ? <Stat icon={<TrendingUp size={15} color={TEAL} />} color={TEAL} label="Revenue (today)" value={fmtNaira(todayRevenue)} />
          : <LockedStat icon={<TrendingUp size={15} color={TEAL} />} color={TEAL} label="Revenue (wk)" />}
        {isAdmin
          ? <Stat icon={<TrendingDown size={15} color={RED} />} color={RED} label="Expenditure (wk)" value={fmtNaira(summary?.expenditure)} />
          : canSeeDailyRevenue
          ? <Stat icon={<TrendingDown size={15} color={RED} />} color={RED} label="Expenditure (today)" value={fmtNaira(todayExpense)} />
          : <Stat icon={<TrendingDown size={15} color={RED} />} color={RED} label="Expenditure (wk)" value={fmtNaira(summary?.expenditure)} />}
      </div>

      {canLog && <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <button className="neu-press" onClick={() => openAdd("revenue")} style={{ flex: 1, background: SURFACE, boxShadow: SHADOW_SOFT, color: TEAL_TEXT, border: "none", borderRadius: 999, padding: "11px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", justifyContent: "center", gap: 6 }}><Plus size={15} /> Revenue</button>
        <button className="neu-press" onClick={() => openAdd("expense")} style={{ flex: 1, background: SURFACE, boxShadow: SHADOW_SOFT, color: RED_TEXT, border: "none", borderRadius: 999, padding: "11px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", justifyContent: "center", gap: 6 }}><Plus size={15} /> Expense</button>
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
