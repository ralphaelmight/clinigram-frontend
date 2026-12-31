import React, { useState, useEffect } from "react";
import { CalendarDays } from "lucide-react";
import { RED, RED_TEXT, TEAL, TEAL_TEXT, WHITE, SURFACE, MUTE, FAINT, SHADOW_CHIP, isAdminTier, fmtNaira, fmtDate, todayISO, useSummary, TopBar, Card, SkeletonList, inputStyle, Row, LockedRow } from "../ui.jsx";
import { MoneyHead, MoneyBreakdown } from "../components/Money.jsx";

/* ----------------------------- Report ----------------------------- */

export function Report({ currentUser, ready, active }) {
  const isAdmin = isAdminTier(currentUser.role);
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
        {isAdmin ? <Row label="Total revenue" value={fmtNaira(summary.revenue)} color={TEAL} /> : <LockedRow label="Total revenue" />}
        <Row label="Total expenditure" value={fmtNaira(summary.expenditure)} color={RED} />
        {isAdmin ? <Row label="Net position" value={fmtNaira(summary.netPosition)} color={summary.netPosition >= 0 ? TEAL : RED} bold /> : <LockedRow label="Net position" />}
        <Row label="New patient folders" value={summary.newPatients} />
        <Row label="Items needing reorder" value={summary.lowStockItems.length} color={summary.lowStockItems.length ? RED : undefined} />
        <Row label="Items expiring/expired" value={summary.expiringItems.length} color={summary.expiringItems.length ? RED : undefined} />
        <Row label="Cash reconciliations logged" value={summary.reconciliationsCount} />
        {isAdmin && summary.reconciliationsCount > 0 && <Row label="Total cash variance" value={fmtNaira(summary.totalVariance)} color={Number(summary.totalVariance) === 0 ? TEAL : RED} />}
      </Card>

      {isAdmin && summary.revenueByCategory && summary.revenueByCategory.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: TEAL_TEXT, marginBottom: 8 }}>Revenue breakdown</div>
          {summary.revenueByCategory.map((r) => <Row key={r.cat} label={r.cat} value={fmtNaira(r.total)} />)}
        </Card>
      )}
      {!isAdmin && (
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
export function ExecutiveReports({ ready, transactions, active }) {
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
