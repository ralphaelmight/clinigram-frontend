// Loads a large screen only when it is first shown.
import React, { Suspense, lazy } from "react";
import { SURFACE, INK, MUTE, SkeletonList } from "./ui.jsx";

// A screen's file can fail to arrive (connection dropped, or the app was updated since it opened).
class LoadBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" data-fm-load-error style={{ ...this.props.style, textAlign: "center", padding: "36px 20px", color: MUTE }}>
        <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 12 }}>Couldn&apos;t load this screen</div>
        <button type="button" onClick={() => window.location.reload()} style={{ background: "#edf6f6", color: INK, border: "1px solid #b5cfcf", borderRadius: 12, padding: "9px 18px", fontWeight: 600, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>Reload the app</button>
      </div>
    );
  }
}

const POPUP = { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50, background: SURFACE, borderRadius: "24px 24px 0 0", boxShadow: "0 -8px 32px rgba(26,26,46,0.12)" };

function load(importer, name, popup) {
  const Screen = lazy(() => importer().then((m) => ({ default: m[name] })));
  const loading = <div role="status" aria-label="Loading" data-fm-modal={popup ? "" : undefined} style={popup ? { ...POPUP, padding: 20 } : { padding: 16 }}><SkeletonList /></div>;
  return function Lazy(props) {
    return (
      <LoadBoundary style={popup ? POPUP : undefined}>
        <Suspense fallback={loading}><Screen {...props} /></Suspense>
      </LoadBoundary>
    );
  };
}

export const lazyScreen = (importer, name) => load(importer, name, false);
export const lazySheet = (importer, name) => load(importer, name, true);
