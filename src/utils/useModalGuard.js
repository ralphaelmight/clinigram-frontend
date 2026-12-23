// Stops a pop-up from throwing away typing by accident (tap outside, X, swipe, Escape), and lets
// Escape close it. Closing after a successful save calls onClose directly and is never asked about.
import { useEffect, useRef } from "react";

const open = []; // topmost last, so Escape closes only the pop-up in front

const read = (el) => (el.type === "checkbox" || el.type === "radio" ? String(el.checked) : el.value);
const tracked = (el) => el?.matches?.("input, textarea, select") && !el.closest("[data-nodirty]") && el.type !== "file";

export function useModalGuard(onClose, isDirty) {
  const before = useRef(new Map());
  const panel = useRef(null);

  const unsaved = () =>
    [...before.current].some(([el, value]) => el.isConnected && !el.disabled && read(el) !== value && read(el) !== "");

  const requestClose = () => {
    if ((isDirty || unsaved)() && !window.confirm("Discard what you've typed?")) return;
    onClose?.();
  };

  const latest = useRef(requestClose);
  latest.current = requestClose;

  useEffect(() => {
    const mine = () => latest.current();
    open.push(mine);
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && open[open.length - 1] === mine) { e.preventDefault(); mine(); }
    };
    window.addEventListener("keydown", onKey);
    const previous = document.activeElement;
    if (!panel.current?.contains(previous)) panel.current?.focus({ preventScroll: true });
    return () => {
      open.splice(open.indexOf(mine), 1);
      window.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return {
    requestClose,
    panelProps: {
      ref: panel,
      role: "dialog",
      "aria-modal": true,
      tabIndex: -1,
      // Remember what each field held before it was first touched.
      onFocusCapture: (e) => { if (tracked(e.target) && !before.current.has(e.target)) before.current.set(e.target, read(e.target)); },
    },
  };
}
