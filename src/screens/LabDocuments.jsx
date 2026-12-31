import React, { useState, useEffect } from "react";
import { X, FileText, ScrollText } from "lucide-react";
import { RED_TEXT, TEAL_TEXT, SURFACE, MUTE, FAINT, LINE, SHADOW_SOFT, Input, TextArea, RED, TEAL, WHITE, SHADOW_CTA, todayISO, Sheet, Field, inputStyle, PrimaryButton, GhostButton, ErrorBanner } from "../ui.jsx";
import { api, postForBlob } from "../api";
import { haptic } from "../lib/haptics";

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
  // Differ by gender: filled in once it is chosen, from the server's table.
  { parameter: "HGB", unit: "g/dl", range: "" },
  { parameter: "HCT", unit: "%", range: "" },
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

export function LabReportSheet({ onClose }) {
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

  // Show the reference ranges that will be printed. The server applies them whatever is shown here.
  const [ranges, setRanges] = useState(null);
  useEffect(() => { api.get("/api/lab-reference-ranges").then(setRanges).catch(() => {}); }, []);
  useEffect(() => {
    if (!ranges) return;
    setRows((prev) => prev.map((r) => {
      const d = ranges[r.parameter.trim()];
      if (!d || (r.range && r.range !== d.Female && r.range !== d.Male)) return r; // typed by hand
      const range = patient.gender ? d[patient.gender] : d.Female === d.Male ? d.Female : "";
      return range === r.range ? r : { ...r, range };
    }));
  }, [ranges, patient.gender, reportType, investigation]);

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

export function MedicalReportSheet({ onClose }) {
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
