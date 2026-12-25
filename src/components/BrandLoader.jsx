// A branded "please wait" screen, used instead of plain "Loading..." text.
import React, { useEffect, useState } from "react";
import AnimatedLogo from "./AnimatedLogo";

// If it takes this long, the server is probably waking up: say so, so nobody thinks it froze.
const SLOW_AFTER_MS = 6000;

export default function BrandLoader({ label = "Loading", onRed = false }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);
  const text = onRed ? "#ffffff" : "#545b66";
  // Raised and carved shapes, lit from the top left, tuned to whichever ground the screen is on.
  const raised = onRed
    ? "12px 12px 26px #b92015, -12px -12px 26px #ff4638, inset 2px 2px 3px rgba(255,255,255,0.35), inset -2px -2px 4px rgba(110,10,0,0.45)"
    : "12px 12px 26px #a9c2c2, -12px -12px 26px #ffffff, inset 2px 2px 3px #ffffff, inset -2px -2px 4px rgba(110,145,145,0.45)";
  const carved = onRed
    ? "inset 3px 3px 7px #b92015, inset -3px -3px 7px #ff4638"
    : "inset 3px 3px 7px #a9c2c2, inset -3px -3px 7px #ffffff";
  return (
    <div role="status" aria-live="polite" style={{
      minHeight: "100dvh", background: onRed ? "#e42a1b" : "#e2eeee", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 20, padding: "0 32px", textAlign: "center",
    }}>
      <span style={{ width: 120, height: 120, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: onRed ? "#e42a1b" : "#e2eeee", boxShadow: raised }}>
        <span className="fm-breathe"><AnimatedLogo size={72} animate={false} /></span>
      </span>
      <div style={{ color: text, fontSize: 13.5, fontWeight: 600 }}>{label}</div>
      <span style={{ padding: "9px 16px", borderRadius: 999, boxShadow: carved }} aria-hidden="true">
        <span className="fm-dots" style={{ color: onRed ? "#ffffff" : "#1b6c70" }}><i /><i /><i /></span>
      </span>
      {slow && <div style={{ color: text, fontSize: 12, maxWidth: 260 }}>Still working. The server can take up to a minute to wake up.</div>}
    </div>
  );
}
