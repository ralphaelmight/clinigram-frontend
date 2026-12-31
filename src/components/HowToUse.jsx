import React from "react";
import { MapPin, Fingerprint, Smartphone, Timer, LogOut, CalendarClock, Users, Lock, ShieldCheck, Moon } from "lucide-react";
import { RED, RED_TEXT, TEAL, TEAL_TEXT, WHITE, INK, MUTE, SURFACE, SHADOW_CHIP, SHADOW_CTA, SHADOW_SOFT, ClinigramMark, Card, LINE } from "../ui.jsx";

// The shift, in order, then the things worth knowing. Each line is [icon, text].
const HOW_STEPS = [
  { title: "Start your shift", tone: TEAL_TEXT, lines: [
    [MapPin, "Be at the clinic with your location on."],
    [Fingerprint, "Tap your name, then use your PIN or fingerprint. That is your time-in."],
  ] },
  { title: "While you work", tone: TEAL_TEXT, lines: [
    [Smartphone, "Keep the app open. It can only check where you are while it is on screen."],
    [MapPin, "Keep location on. If it goes off, you have 30 minutes to turn it back on."],
    [Timer, "Away from the clinic for 30 minutes? You are signed out."],
  ] },
  { title: "Before you leave", tone: RED_TEXT, lines: [
    [LogOut, "Sign out: open Settings, then tap Switch user / sign out."],
    [CalendarClock, "If you don't, your next shift may have no time-in."],
  ] },
];
const HOW_SAFE = [
  [Users, "Check your own name is showing before you record anything."],
  [Lock, "Never share your PIN or let someone work under your name."],
  [ShieldCheck, "On a shared phone or computer, sign out as soon as you finish."],
];
const HOW_HELP = [
  ["Location is off", "Turn location on in your phone settings and allow it for this app."],
  ["You must be at the clinic", "Move near a window or step outside for a better signal, then try again."],
  ["Forgot your PIN, or fingerprint not working", "Ask an Admin."],
];

function HowLine({ icon: Icon, tone, children }) {
  return (
    <div style={{ display: "flex", gap: 11, alignItems: "flex-start", padding: "7px 0" }}>
      <div style={{ width: 32, height: 32, borderRadius: 11, background: SURFACE, boxShadow: SHADOW_CHIP, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={16} color={tone} aria-hidden="true" />
      </div>
      <div style={{ fontSize: 13.5, color: INK, lineHeight: 1.45, paddingTop: 6 }}>{children}</div>
    </div>
  );
}

function HowHeading({ children }) {
  return <h3 style={{ margin: "22px 4px 10px", fontSize: 11.5, fontWeight: 800, color: MUTE, letterSpacing: "0.08em", textTransform: "uppercase" }}>{children}</h3>;
}

// On a computer the page gets a wide window with the three steps side by side. The rules live
// here so that they apply on the sign-in screen too.
const HOW_CSS = `
  @media (min-width: 900px) {
    .fm-sheet:has(.how-page) { max-width: min(1120px, 94vw) !important; max-height: 92dvh !important; margin: auto !important; border-radius: 24px !important; }
    .how-page { zoom: 1.12; }
    .how-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .how-steps > li { flex-direction: column; }
    .how-steps .how-connector { display: none; }
    .how-steps .how-body { display: flex; flex-direction: column; padding-top: 10px; }
    .how-steps .how-body > div { flex: 1; }
    .how-rest { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  }
`;

export default function HowToUse() {
  return (
    <div className="how-page" style={{ textAlign: "left", paddingBottom: 4 }}>
      <style>{HOW_CSS}</style>
      <div style={{ background: `linear-gradient(135deg, ${RED}, ${RED_TEXT})`, borderRadius: "24px 24px 24px 10px", padding: "18px 20px", boxShadow: SHADOW_CTA, display: "flex", alignItems: "center", gap: 14, color: WHITE, marginBottom: 20 }}>
        <ClinigramMark size={46} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.25 }}>Your shift in 3 steps</div>
          <div style={{ fontSize: 12.5, opacity: 0.95, marginTop: 3 }}>Sign in, keep it open, sign out.</div>
        </div>
      </div>

      <ol className="how-steps" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {HOW_STEPS.map((step, i) => (
          <li key={step.title} style={{ display: "flex", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div aria-hidden="true" style={{ width: 34, height: 34, borderRadius: "50%", background: step.tone, boxShadow: SHADOW_CHIP, color: WHITE, fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              {i < HOW_STEPS.length - 1 && <div className="how-connector" style={{ flex: 1, width: 3, borderRadius: 2, background: LINE, margin: "6px 0" }} />}
            </div>
            <div className="how-body" style={{ flex: 1, minWidth: 0, paddingBottom: 16 }}>
              <Card style={{ padding: "14px 16px" }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: step.tone, marginBottom: 4 }}>{step.title}</div>
                {step.lines.map(([icon, text]) => <HowLine key={text} icon={icon} tone={step.tone}>{text}</HowLine>)}
              </Card>
            </div>
          </li>
        ))}
      </ol>

      <div style={{ background: INK, color: WHITE, borderRadius: "24px 24px 10px 24px", padding: "16px 18px", boxShadow: SHADOW_SOFT, display: "flex", gap: 13, alignItems: "flex-start" }}>
        <Moon size={26} color={TEAL} aria-hidden="true" style={{ flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 800, fontSize: 14.5 }}>On night duty?</div>
          <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 3, opacity: 0.92 }}>Use the clinic computer. Keep the app open and do not let the computer sleep. If the app cannot be reached for 30 minutes, you are signed out. Sign out before you leave in the morning.</div>
        </div>
      </div>

      <div className="how-rest">
      <section>
      <HowHeading>Keep records right</HowHeading>
      <Card style={{ padding: "10px 16px" }}>
        {HOW_SAFE.map(([icon, text]) => <HowLine key={text} icon={icon} tone={TEAL_TEXT}>{text}</HowLine>)}
      </Card>

      </section>
      <section>
      <HowHeading>If you get stuck</HowHeading>
      {HOW_HELP.map(([problem, fix]) => (
        <Card key={problem} flat style={{ marginBottom: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: INK }}>{problem}</div>
          <div style={{ fontSize: 12.5, color: MUTE, lineHeight: 1.45, marginTop: 3 }}>{fix}</div>
        </Card>
      ))}
      </section>
      </div>
    </div>
  );
}
