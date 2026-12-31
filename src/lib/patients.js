// Patient folders are searched and paged by the server, so the whole register is never downloaded.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

const CHANGED = "fm:patients-changed";
// Call after any save that adds, edits, moves or removes a folder.
export const patientsChanged = () => window.dispatchEvent(new Event(CHANGED));

function useDebounced(value, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (value === settled) return undefined;
    const timer = setTimeout(() => setSettled(value), value ? ms : 0);
    return () => clearTimeout(timer);
  }, [value, ms, settled]);
  return settled;
}

// Reads `path` (none when null), again whenever it changes or a folder is saved. Only the newest
// reply counts, so a slow earlier search can't replace a later one.
export function useRead(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const newest = useRef(0);
  const refresh = useCallback(async () => {
    const mine = ++newest.current;
    if (!path) return;
    try {
      const data = await api.get(path);
      if (mine === newest.current) setState({ path, data, error: null });
    } catch (e) {
      if (mine === newest.current) setState((s) => ({ ...s, path, error: e.message }));
    }
  }, [path]);
  useEffect(() => {
    refresh();
    window.addEventListener(CHANGED, refresh);
    return () => window.removeEventListener(CHANGED, refresh);
  }, [refresh]);
  return { ...state, current: state.path === path, refresh };
}

// Up to `limit` patients matching what has been typed, for the pick-a-patient boxes.
export function usePatientMatches(query, { standalone = false, limit = 5 } = {}) {
  const q = useDebounced(query.trim());
  const path = q ? `/api/patients?q=${encodeURIComponent(q)}&limit=${limit}${standalone ? "&standalone=1" : ""}` : null;
  const read = useRead(path);
  const searching = !!query.trim() && (q !== query.trim() || !read.current);
  return { matches: query.trim() && read.data ? read.data.rows : [], searching };
}

const PAGE = 40;

// The folder list: patients who aren't in a family, and family folders, newest first.
export function useFolders(query, only) {
  const q = useDebounced(query.trim());
  const key = `${only || "all"}|${q}`;
  const [shown, setShown] = useState({ key, limit: PAGE });
  const limit = shown.key === key ? shown.limit : PAGE;
  const read = useRead(`/api/folders?limit=${limit}${only ? `&only=${only}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const rows = read.data?.rows || [];
  const total = read.data?.total || 0;
  return {
    rows,
    total,
    counts: read.data?.counts,
    more: total > rows.length ? () => setShown({ key, limit: limit + PAGE }) : null,
    // Shaped like the other lists, for the loading and error states.
    col: { loaded: !!read.data || !!read.error, error: read.error, data: rows, refresh: read.refresh },
  };
}
