import React, { useState } from "react";
import { api } from "../api";

// "Change qty" and "Remove" for one item on an open visit's bill. The server corrects the bill
// and stock; `onChanged` gets the new quantity (0 when removed).
const link = { border: "none", background: "none", padding: "6px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700 };

export default function VisitItemActions({ visitId, item, onChanged }) {
  const [mode, setMode] = useState(null); // "qty" | "remove"
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/api/visits/${visitId}/items/${item.id}`;

  const run = async (newQty) => {
    setBusy(true); setError("");
    try {
      if (newQty === 0) await api.del(url);
      else await api.put(url, { quantity: newQty });
      setMode(null);
      await onChanged(newQty);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const saveQty = () => {
    const n = Number(qty);
    if (!(n > 0)) { setError("Enter a quantity above 0, or use Remove."); return; }
    run(n);
  };
  const cancel = () => { setMode(null); setError(""); };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        {mode === "qty" ? (
          <>
            <input type="number" inputMode="decimal" min="1" autoFocus value={qty} onChange={(e) => setQty(e.target.value)} aria-label={`Quantity of ${item.description}`}
              style={{ width: 80, padding: "7px 8px", borderRadius: 10, border: "1.5px solid #2b7a7e", fontSize: 14, fontFamily: "inherit", textAlign: "center" }} />
            <button type="button" disabled={busy} onClick={saveQty} style={{ ...link, color: "#2b7a7e" }}>{busy ? "Saving..." : "Save"}</button>
            <button type="button" disabled={busy} onClick={cancel} style={{ ...link, color: "#6b7280" }}>Cancel</button>
          </>
        ) : mode === "remove" ? (
          <>
            <button type="button" disabled={busy} onClick={() => run(0)} style={{ ...link, color: "#e93223" }}>{busy ? "Removing..." : "Tap again to remove"}</button>
            <button type="button" disabled={busy} onClick={cancel} style={{ ...link, color: "#6b7280" }}>Keep it</button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => { setQty(String(Number(item.quantity))); setError(""); setMode("qty"); }} style={{ ...link, color: "#2b7a7e" }}>Change qty</button>
            <button type="button" onClick={() => { setError(""); setMode("remove"); }} style={{ ...link, color: "#e93223" }}>Remove</button>
          </>
        )}
      </div>
      {error && <div role="alert" style={{ fontSize: 12, color: "#e93223", fontWeight: 600 }}>{error}</div>}
    </div>
  );
}
