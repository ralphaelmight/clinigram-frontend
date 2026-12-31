// Works out whether a signed-in person is still at the clinic.
//
// Phone and computer locations are often rough, especially indoors, and one bad reading must never
// sign anyone out. So:
//   - a reading counts as "outside" only if the person is outside even allowing for its error;
//   - it takes two such readings, a few seconds apart, to start the countdown;
//   - when the countdown ends, one more fresh "outside" reading is needed (a phone that has just
//     woken up must look again before acting);
//   - a web app can only look while it is open on screen. It cannot follow anyone while closed, so
//     if it has not been on screen for 30 minutes it looks first: still at the clinic, they stay
//     signed in; away from it, they are signed out at once;
//   - no location, no access: a saved sign-in is dropped if the location can't be read when the app
//     is opened, and after 30 minutes if it is turned off while the app is in use.

export const GRACE_MS = 30 * 60 * 1000; // how long after leaving before sign-out
export const AWAY_MS = 30 * 60 * 1000; // off screen longer than this, and there is no countdown if they are away
const CONFIRM_GAP_MS = 10 * 1000; // the two "outside" readings must be at least this far apart
const CONFIRM_AFTER_MS = 12 * 1000; // when to ask for the second one
const PENDING_EXPIRES_MS = 2 * 60 * 1000; // a lone "outside" reading older than this is forgotten
const FRESH_MS = 60 * 1000; // a reading older than this is ignored
const LOOK_EVERY_MS = 60 * 1000;
const LOOK_AGAIN_MS = 20 * 1000; // while waiting for the final reading
const FIRST_FIX_MS = 60 * 1000; // how long a slow phone gets to give a first reading

export function distanceMetres(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// "inside", "outside", or "unsure" (too rough a reading to say they have left).
export function classify(coords, clinic) {
  const distance = distanceMetres(coords.latitude, coords.longitude, clinic.lat, clinic.lng);
  if (distance <= clinic.radius) return "inside";
  return distance - (coords.accuracy || 0) > clinic.radius ? "outside" : "unsure";
}

export function watchPresence({
  clinic, geo, memory,
  onCountdown, // seconds left, 0 while taking the final reading, or null
  onLeft, // (reason, seconds since they left, or since the app was last open)
  onLocationOff, // true when the device refuses to give a location
  doc = document, now = Date.now,
}) {
  let stopped = false;
  let firstOutsideAt = null;
  let lastOutsideAt = null;
  let deadline = null;
  let ticker = null;
  let confirmTimer = null;
  let lookedAt = 0;
  let firstStamp = null;
  let watchId = null;
  let poll = null;

  // True after a long time off screen, until a reading shows where they are now.
  let returning = false;
  // True while a saved sign-in has not yet had a single reading to back it up.
  let unverified = !!memory.getLastOpen();
  let lostAt = null; // when the location stopped being readable
  let firstFixTimer = null;

  const awayTooLong = () => {
    const before = memory.getLastOpen();
    return !!before && now() - before > AWAY_MS;
  };
  const secondsSinceOpen = () => Math.round((now() - memory.getLastOpen()) / 1000);
  // Notes that the app is on screen now. After a long gap the old time is kept until a reading says
  // where they are, so that reloading the app cannot skip the check.
  const stillOpen = () => {
    if (stopped) return;
    if (awayTooLong()) {
      if (!returning) unverified = true;
      returning = true;
    }
    else if (!returning) memory.setLastOpen(now());
  };
  // Going off screen notes the time. Coming back checks how long it has been, then looks.
  const onVisibility = () => {
    stillOpen();
    if (doc.visibilityState === "visible") look();
  };

  const clearOutside = () => {
    firstOutsideAt = lastOutsideAt = deadline = null;
    clearInterval(ticker); ticker = null;
    clearTimeout(confirmTimer); confirmTimer = null;
    onCountdown(null);
  };

  const leave = (reason) => {
    const since = reason === "left_building" ? deadline - GRACE_MS : lostAt ?? memory.getLastOpen() ?? now();
    const secondsAgo = reason === "app_closed" ? secondsSinceOpen() : Math.round((now() - since) / 1000);
    stop();
    onLeft(reason, secondsAgo);
  };

  const tick = () => {
    const left = Math.ceil((deadline - now()) / 1000);
    onCountdown(Math.max(0, left));
    if (left <= 0 && now() - lookedAt >= LOOK_AGAIN_MS) look(true);
  };

  const onReading = (pos) => {
    if (stopped) return;
    const t = now();
    if (pos.timestamp && t - pos.timestamp > FRESH_MS) return;
    if (doc.visibilityState === "visible") stillOpen();
    onLocationOff(false);
    unverified = false;
    lostAt = null;
    clearTimeout(firstFixTimer); firstFixTimer = null;
    const where = classify(pos.coords, clinic);

    if (where === "inside") {
      clearOutside();
      memory.setOutsideSince(null);
      returning = false;
      if (doc.visibilityState === "visible") memory.setLastOpen(now());
      return;
    }
    if (where !== "outside") return;

    if (deadline !== null) {
      lastOutsideAt = t;
      if (t >= deadline) leave("left_building");
      return;
    }
    if (firstOutsideAt === null || t - lastOutsideAt > PENDING_EXPIRES_MS) {
      firstOutsideAt = lastOutsideAt = t;
      firstStamp = pos.timestamp ?? null;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => look(true), CONFIRM_AFTER_MS);
      return;
    }
    // The same remembered reading handed over again is not a second look.
    if (firstStamp !== null && pos.timestamp === firstStamp) return;
    lastOutsideAt = t;
    if (t - firstOutsideAt < CONFIRM_GAP_MS) return;
    // Reopened away from the clinic after a long gap: no countdown.
    if (returning) { leave("app_closed"); return; }

    // Kept on the device, so that reloading the app does not start the wait again.
    const since = memory.getOutsideSince() || firstOutsideAt;
    memory.setOutsideSince(since);
    deadline = since + GRACE_MS;
    ticker = setInterval(tick, 1000);
    tick();
  };

  const onFailure = (err) => {
    // 1 = permission refused, 2 = no position available. A slow reply (3) is nothing to report.
    if (stopped) return;
    const off = err?.code === 1 || err?.code === 2;
    // Opening the app without a location: not let in. Refused is final at once; a slow or missing
    // reading gets a minute and another try, so that poor signal indoors signs nobody out.
    if (unverified) {
      if (err?.code === 1) { leave("no_location"); return; }
      if (firstFixTimer !== null) return;
      firstFixTimer = setTimeout(() => {
        firstFixTimer = null;
        if (unverified && doc.visibilityState === "visible") leave("no_location");
      }, FIRST_FIX_MS);
      look(true);
      return;
    }
    if (!off) return;
    lostAt ??= now();
    onLocationOff(true);
  };

  function look(precise = false) {
    if (stopped) return;
    lookedAt = now();
    geo.getCurrentPosition(onReading, onFailure, { enableHighAccuracy: precise, maximumAge: 0, timeout: 20000 });
  }

  if (doc.visibilityState === "visible") stillOpen();
  doc.addEventListener("visibilitychange", onVisibility);
  watchId = geo.watchPosition(onReading, onFailure, { enableHighAccuracy: false, maximumAge: 30000, timeout: 30000 });
  poll = setInterval(() => {
    if (doc.visibilityState !== "visible") return;
    stillOpen();
    if (lostAt !== null && now() - lostAt >= GRACE_MS) { leave("no_location"); return; }
    look();
  }, LOOK_EVERY_MS);
  if (doc.visibilityState === "visible") look();

  function stop() {
    if (stopped) return;
    clearOutside();
    stopped = true;
    clearTimeout(firstFixTimer);
    clearInterval(poll);
    doc.removeEventListener("visibilitychange", onVisibility);
    geo.clearWatch(watchId);
  }

  return stop;
}
