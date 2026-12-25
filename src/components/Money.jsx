// The Executive Reports infographics: rolling figures, a plain-language summary, a money-flow
// diagram, categories that open to their entries, and a running total against the period before.
//
// Only Admins and Super Admins are shown these; App.jsx decides that.
import React, { useEffect, useState } from "react";
import {
  Activity, BedDouble, ChevronDown, ChevronRight, FileText, FlaskConical, Package, Pill,
  Receipt, Stethoscope, Users, Wallet, Wrench, Zap, Monitor,
} from "lucide-react";

const RED = "#e93223";
const TEAL = "#0e979e";
const INK = "#1a1a2e";
const MUTE = "#545b66";
const SURFACE = "#e2eeee";
const SHADOW = "8px 8px 17px #a9c2c2, -8px -8px 17px #ffffff, inset 2px 2px 2px #ffffff, inset -2px -2px 3px rgba(110,145,145,0.4)";
const panel = { background: SURFACE, borderRadius: 24, padding: 18, boxShadow: SHADOW, minWidth: 0 };
const small = { fontSize: 12, color: MUTE, fontWeight: 600 };
const ICONS = {
  Consultation: Stethoscope, "Folder Opening": FileText, Procedure: Activity, Investigation: FlaskConical,
  Admission: BedDouble, "Pharmacy Sale": Pill, "Visit Payment": Wallet, Salaries: Users, Utilities: Zap,
  "Supplies Purchase": Package, Equipment: Monitor, Maintenance: Wrench,
};

const naira = (n) => {
  const v = Math.round(Number(n || 0));
  return `${v < 0 ? "−" : ""}₦${Math.abs(v).toLocaleString("en-NG")}`;
};
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

/* ----------------------------- periods ----------------------------- */

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const ms = (s) => Date.parse(`${s}T00:00:00Z`);

// First and last calendar day of a week / month / quarter / year, `offset` periods back.
export function periodRange(type, offset, today) {
  const d = new Date(ms(today));
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  if (type === "month") return [iso(Date.UTC(y, m - offset, 1)), iso(Date.UTC(y, m - offset + 1, 0))];
  if (type === "quarter") {
    const first = Math.floor(m / 3) * 3 - offset * 3;
    return [iso(Date.UTC(y, first, 1)), iso(Date.UTC(y, first + 3, 0))];
  }
  if (type === "year") return [iso(Date.UTC(y - offset, 0, 1)), iso(Date.UTC(y - offset, 11, 31))];
  const monday = ms(today) - ((d.getUTCDay() + 6) % 7) * DAY - offset * 7 * DAY;
  return [iso(monday), iso(monday + 6 * DAY)];
}

// The points along the running-total chart: days, weeks of a quarter, or months of a year.
function buckets(type, [start, end]) {
  const out = [];
  if (type === "year") {
    const y = Number(start.slice(0, 4));
    for (let m = 0; m < 12; m += 1) {
      const last = iso(Date.UTC(y, m + 1, 0));
      out.push({ end: last, label: new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) });
    }
    return out;
  }
  const step = type === "quarter" ? 7 : 1;
  for (let t = ms(start); t <= ms(end); t += step * DAY) {
    const last = iso(Math.min(t + (step - 1) * DAY, ms(end)));
    const label = type === "week"
      ? new Date(t).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })
      : shortDate(iso(t));
    out.push({ end: last, label });
  }
  return out;
}

/* ----------------------------- rolling figure ----------------------------- */

export function Odometer({ value, size = "clamp(28px, 9vw, 42px)", color = INK }) {
  // Starts at zero, then rolls to the figure. Later changes roll on from the old figure.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(Number(value || 0)), 60);
    return () => clearTimeout(t);
  }, [value]);
  const chars = [...naira(shown)];
  return (
    <div role="img" aria-label={naira(value)} style={{ display: "flex", fontSize: size, fontWeight: 700, lineHeight: 1.2, height: "1.2em", overflow: "hidden", color, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
      {chars.map((ch, i) => /\d/.test(ch) ? (
        // The hidden digit gives the slot its real width (a "1" is narrower than a "0").
        <span key={chars.length - i} aria-hidden="true" style={{ position: "relative", display: "inline-block", height: "1.2em" }}>
          <span style={{ visibility: "hidden" }}>{ch}</span>
          <span style={{ position: "absolute", top: 0, left: "50%", display: "flex", flexDirection: "column", alignItems: "center", transform: `translate(-50%, ${-1.2 * Number(ch)}em)`, transition: "transform 1.1s cubic-bezier(.2,.8,.2,1)" }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n} style={{ display: "block", height: "1.2em" }}>{n}</span>)}
          </span>
        </span>
      ) : <span key={chars.length - i} aria-hidden="true">{ch}</span>)}
    </div>
  );
}

const Key = ({ color, children }) => (
  <span style={{ ...small, display: "inline-flex", alignItems: "center", gap: 6 }}>
    <i style={{ width: 9, height: 9, borderRadius: 3, background: color }} />{children}
  </span>
);

/* ----------------------------- headline and summary ----------------------------- */

function sentence({ revenue, expenditure, expenseList }) {
  const rev = Number(revenue || 0), exp = Number(expenditure || 0);
  if (!exp && !rev) return null;
  const top = expenseList?.[0];
  const cost = top && exp ? <> <b>{top.cat}</b> was the biggest cost ({Math.round((top.total / exp) * 100)}% of spending).</> : null;
  if (rev - exp < 0) return <>Spending was <b>{naira(exp - rev)} more</b> than revenue.{cost}</>;
  return <>You kept <b>{"₦"}{Math.round(((rev - exp) / rev) * 100)} of every {"₦"}100</b> earned.{cost}</>;
}

export const byTotal = (list) => [...(list || [])].map((r) => ({ cat: r.cat, total: Number(r.total) })).sort((a, b) => b.total - a.total);

// The top card: the net figure, money in and out, and one sentence about them.
export function MoneyHead({ label, revenue, expenditure, expenseByCategory }) {
  if (expenditure == null) return <div style={{ ...panel, ...small }}>Loading figures...</div>;
  const note = sentence({ revenue, expenditure, expenseList: byTotal(expenseByCategory) });
  return (
    <div style={panel}>
      <div style={small}>Net position · {label}</div>
      <Odometer value={revenue - expenditure} />
      <div style={{ display: "flex", flexWrap: "wrap", columnGap: 16, rowGap: 4, marginTop: 2 }}>
        <Key color={TEAL}>In {naira(revenue)}</Key>
        <Key color={RED}>Out {naira(expenditure)}</Key>
      </div>
      {note && <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 10, background: "#edf6f6", borderRadius: 14, padding: "10px 12px" }}>{note}</div>}
    </div>
  );
}

/* ----------------------------- flow diagram ----------------------------- */

// At most four named items a side; the rest, and anything outside the category lists, are grouped.
function trim(list, total) {
  const head = list.slice(0, list.length > 5 ? 4 : 5);
  const rest = total - head.reduce((s, r) => s + r.total, 0);
  return rest >= 1 ? [...head, { cat: "Other items", total: rest }] : head;
}

function Flow({ revenue, expenditure, revenueList, expenseList }) {
  const left = trim(revenueList, revenue);
  const right = trim(expenseList, expenditure);
  const net = revenue - expenditure;
  if (net > 0) right.push({ cat: "Kept", total: net, color: "#17181a" });
  if (net < 0) left.push({ cat: "Shortfall", total: -net, color: "#9aa0ac" });
  const total = Math.max(revenue, expenditure);
  const scale = 190 / total;
  const layout = (list) => {
    let y = 0;
    return list.map((r) => {
      const h = Math.max(r.total * scale, 2), slot = Math.max(h, 28);
      const node = { ...r, h, y: y + (slot - h) / 2, c: y + slot / 2 };
      y += slot + 6;
      return node;
    });
  };
  const L = layout(left), R = layout(right);
  const height = Math.max(200, ...[L, R].map((a) => Math.max(a[a.length - 1].c + 16, a[a.length - 1].y + a[a.length - 1].h + 4)));
  const midTop = (height - total * scale) / 2;
  const side = (nodes, isLeft) => {
    let mid = midTop;
    return nodes.map((d) => {
      const color = d.color || (isLeft ? TEAL : RED);
      const th = d.total * scale, x0 = isLeft ? 108 : 173, x1 = isLeft ? 167 : 232, mx = (x0 + x1) / 2;
      const a = isLeft ? d.y : mid, b = isLeft ? mid : d.y;
      mid += th;
      const tx = isLeft ? 97 : 243, anchor = isLeft ? "end" : "start";
      return (
        <g key={d.cat}>
          <path d={`M${x0} ${a}C${mx} ${a} ${mx} ${b} ${x1} ${b}L${x1} ${b + th}C${mx} ${b + th} ${mx} ${a + th} ${x0} ${a + th}Z`} fill={color} opacity=".28" />
          <rect x={isLeft ? 102 : 232} y={d.y} width="6" height={d.h} rx="2" fill={color} />
          <text x={tx} y={d.c - 2} textAnchor={anchor} fontSize="10.5" fill={INK}>{d.cat}</text>
          <text x={tx} y={d.c + 11} textAnchor={anchor} fontSize="10.5" fontWeight="700" fill={INK}>{naira(d.total)}</text>
        </g>
      );
    });
  };
  const said = `${left.map((r) => `${r.cat} ${naira(r.total)}`).join(", ")}. Going to: ${right.map((r) => `${r.cat} ${naira(r.total)}`).join(", ")}`;
  return (
    <svg viewBox={`0 0 340 ${height}`} width="100%" style={{ display: "block", maxWidth: 560, margin: "0 auto" }} role="img" aria-label={`Money flow. ${said}`}>
      {side(L, true)}
      {side(R, false)}
      <rect x="167" y={midTop} width="6" height={total * scale} rx="2" fill="#17181a" />
    </svg>
  );
}

/* ----------------------------- categories ----------------------------- */

function Categories({ list, total, color, entries, empty }) {
  const [open, setOpen] = useState(null);
  if (!list.length) return <div style={{ ...small, padding: "8px 0" }}>{empty}</div>;
  return list.map((r) => {
    const Icon = ICONS[r.cat] || Receipt;
    const isOpen = open === r.cat;
    const rows = isOpen ? entries(r.cat) : [];
    return (
      <div key={r.cat} style={{ borderBottom: "1px solid #d3e4e4" }}>
        <button onClick={() => setOpen(isOpen ? null : r.cat)} aria-expanded={isOpen} style={{ width: "100%", background: "none", border: "none", padding: "10px 0", cursor: "pointer", fontFamily: "inherit", color: INK, textAlign: "left" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <Icon size={15} color={color} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0 }}>{r.cat}</span>
            <b style={{ whiteSpace: "nowrap" }}>{naira(r.total)}</b>
            <span style={{ ...small, minWidth: 34, textAlign: "right" }}>{Math.round((r.total / total) * 100)}%</span>
            {isOpen ? <ChevronDown size={14} color={MUTE} /> : <ChevronRight size={14} color={MUTE} />}
          </div>
          <div style={{ height: 6, borderRadius: 4, background: "#d3e4e4", marginTop: 7 }}>
            <div style={{ height: "100%", width: `${Math.min(100, (r.total / total) * 100)}%`, borderRadius: 4, background: color }} />
          </div>
        </button>
        {isOpen && (
          <div style={{ padding: "0 0 8px 23px" }}>
            {rows.slice(0, 6).map((t) => (
              <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, ...small, fontWeight: 500, padding: "3px 0" }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shortDate(t.date)}{t.linked_patient_name ? ` · ${t.linked_patient_name}` : ""}{t.note ? ` · ${t.note}` : ""}</span>
                <span style={{ whiteSpace: "nowrap" }}>{naira(t.amount)}</span>
              </div>
            ))}
            {rows.length > 6 && <div style={{ ...small, fontWeight: 500 }}>and {rows.length - 6} more</div>}
            {!rows.length && <div style={{ ...small, fontWeight: 500 }}>Entries are not available here.</div>}
          </div>
        )}
      </div>
    );
  });
}

/* ----------------------------- running total ----------------------------- */

function runningTotal(transactions, type, points) {
  let from = 0, sum = 0;
  const sorted = transactions.filter((t) => t.type === type).sort((a, b) => a.date.localeCompare(b.date));
  return points.map((p) => {
    while (from < sorted.length && sorted[from].date <= p.end) { sum += Number(sorted[from].amount); from += 1; }
    return sum;
  });
}

function Trend({ type, now, before, points, color, thisName, lastName }) {
  const [at, setAt] = useState(null);
  const n = points.length;
  // `now` stops at today; `before` is the whole earlier period.
  const max = Math.max(1, ...now, ...(before || []));
  const X = (i) => 6 + (i * 328) / Math.max(1, n - 1);
  const Y = (v) => 110 - (v / max) * 100;
  const line = (a) => a.slice(0, n).map((v, i) => `${X(i)},${Y(v)}`).join(" ");
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 340;
    setAt(Math.max(0, Math.min(n - 1, Math.round(((x - 6) / 328) * (n - 1)))));
  };
  const ticks = n <= 12 ? points.map((_, i) => i) : [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1];
  return (
    <>
      <div style={{ ...small, minHeight: 34 }} aria-live="polite">
        {at == null
          ? "Running total. Touch the chart to read a point."
          : `By ${points[at].label}: ${at < now.length ? naira(now[at]) : "not reached yet"}${before ? ` · ${lastName.toLowerCase()} ${naira(before[Math.min(at, before.length - 1)])}` : ""}`}
      </div>
      <svg viewBox="0 0 340 128" width="100%" onPointerMove={move} onPointerDown={move} style={{ display: "block", touchAction: "pan-y", cursor: "crosshair", maxWidth: 640, margin: "0 auto" }} role="img" aria-label={`Running total, ${thisName}${before ? ` against ${lastName}` : ""}`}>
        <line x1="6" x2="334" y1="110" y2="110" stroke="#a9c2c2" />
        {before && <polyline points={line(before)} fill="none" stroke="#9aa0ac" strokeWidth="2" strokeDasharray="4 4" />}
        <polyline points={line(now)} fill="none" stroke={color} strokeWidth="2.5" />
        {now.length > 0 && <circle cx={X(now.length - 1)} cy={Y(now[now.length - 1])} r="4" fill={color} />}
        {at != null && <line x1={X(at)} x2={X(at)} y1="6" y2="110" stroke={INK} opacity=".45" />}
        {ticks.map((i) => <text key={i} x={X(i)} y="124" fontSize="10" fill={MUTE} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{points[i].label}</text>)}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <Key color={color}>{thisName}</Key>
        {before && <span style={small}>┄ {lastName}</span>}
      </div>
    </>
  );
}

/* ----------------------------- the full breakdown ----------------------------- */

const NAMES = { week: "week", month: "month", quarter: "quarter", year: "year" };

/**
 * `summary` is the server's report for this period. `transactions` is the list the app already holds, newest first and capped by the server.
 */
export function MoneyBreakdown({ summary, type = "week", offset = 0, transactions = [], today }) {
  const [side, setSide] = useState("expense");
  const revenue = Number(summary.revenue || 0);
  const expenditure = Number(summary.expenditure || 0);
  const revenueList = byTotal(summary.revenueByCategory);
  const expenseList = byTotal(summary.expenseByCategory);

  const range = periodRange(type, offset, today);
  const lastRange = periodRange(type, offset + 1, today);
  // The server sends the newest 2,000 entries only; don't draw a period that may be cut off.
  const oldest = transactions.length >= 2000 ? transactions[transactions.length - 1].date : "";
  const within = ([a, b]) => transactions.filter((t) => t.date >= a && t.date <= b);
  const complete = range[0] > oldest;
  const current = complete ? within(range) : [];

  const points = buckets(type, range);
  const reached = points.findIndex((p) => p.end >= today);
  const now = runningTotal(current, side === "in" ? "revenue" : "expense", points).slice(0, reached < 0 ? points.length : reached + 1);
  const before = lastRange[0] > oldest
    ? runningTotal(within(lastRange), side === "in" ? "revenue" : "expense", buckets(type, lastRange))
    : null;

  const total = side === "in" ? revenue : expenditure;
  const entries = (cat) => current.filter((t) => t.type === (side === "in" ? "revenue" : "expense") && t.category === cat);
  const color = side === "in" ? TEAL : RED;
  const name = NAMES[type];

  if (!revenue && !expenditure) {
    return <div style={{ ...panel, ...small }}>Nothing logged for this {name} yet.</div>;
  }
  const tabStyle = (on) => ({ flex: 1, border: "none", borderRadius: 9, padding: "8px 0", fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", background: on ? "#edf6f6" : "none", color: on ? INK : MUTE, boxShadow: on ? "0 1px 4px #0002" : "none" });

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 14 }}>
      <div style={{ ...panel, gridColumn: "1 / -1" }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Where the money flows</div>
        <Flow revenue={revenue} expenditure={expenditure} revenueList={revenueList} expenseList={expenseList} />
      </div>
      <div style={panel}>
        <div style={{ display: "flex", gap: 3, background: "#d3e4e4", borderRadius: 12, padding: 3 }}>
            <button style={tabStyle(side === "in")} aria-pressed={side === "in"} onClick={() => setSide("in")}>Money in</button>
            <button style={tabStyle(side === "expense")} aria-pressed={side === "expense"} onClick={() => setSide("expense")}>Money out</button>
        </div>
        <div style={{ marginTop: 6 }}>
          <Categories key={`${side}-${type}-${offset}`} list={side === "in" ? revenueList : expenseList} total={total || 1} color={color} entries={entries} empty={side === "in" ? "No revenue logged." : "No expenses logged."} />
        </div>
      </div>
      {complete && (
        <div style={panel}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{side === "in" ? "Revenue" : "Spending"} so far</div>
          <Trend key={`${side}-${type}-${offset}`} type={type} now={now} before={before} points={points} color={color}
            thisName={offset === 0 ? `This ${name}` : "Selected"} lastName={offset === 0 ? `Last ${name}` : `${name[0].toUpperCase()}${name.slice(1)} before`} />
        </div>
      )}
    </div>
  );
}
