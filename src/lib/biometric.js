// Fingerprint / face sign-in. The device's key stays on the device and the server checks its
// signature, so no sign-in token is left behind after signing out.
import { api, setToken } from "../api";

const KEY = (staffId) => `cg_bio_${staffId}`;

// Older versions kept a usable sign-in token here. Clear those records as soon as the app opens.
try {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith("cg_bio_") && !JSON.parse(localStorage.getItem(k) || "null")?.server) localStorage.removeItem(k);
  }
} catch { /* storage unavailable */ }

export async function isBiometricAvailable() {
  try {
    return !!(window.PublicKeyCredential &&
      await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

export function hasBiometric(staffId) {
  try { return !!JSON.parse(localStorage.getItem(KEY(staffId)) || "null")?.server; } catch { return false; }
}

const toBytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

export async function getLocation(role) {
  if (role === "Super Admin") return { lat: null, lng: null };
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, maximumAge: 0 })
    );
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch { return { lat: null, lng: null }; }
}

// Call once signed in (by PIN).
export async function enrollBiometric(staffId, staffName) {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Clinigram FM", id: window.location.hostname },
      user: { id: new TextEncoder().encode(staffId), name: staffName, displayName: staffName },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
      timeout: 60000,
    },
  });
  const publicKey = cred.response.getPublicKey?.();
  if (!publicKey) throw new Error("This browser can't set up fingerprint sign-in.");
  const credId = toB64(cred.rawId);
  await api.post("/api/auth/bio/register", { credId, publicKey: toB64(publicKey), alg: cred.response.getPublicKeyAlgorithm() });
  localStorage.setItem(KEY(staffId), JSON.stringify({ credId, server: true }));
}

// Signs in and returns the user, exactly as a PIN sign-in would.
export async function biometricSignIn(staff) {
  const { credId } = JSON.parse(localStorage.getItem(KEY(staff.id)) || "{}");
  const { challenge } = await api.post("/api/auth/bio/challenge", { staffId: staff.id });
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: toBytes(challenge),
      allowCredentials: [{ type: "public-key", id: toBytes(credId) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  try {
    const r = await api.post("/api/auth/bio/login", {
      staffId: staff.id,
      credId,
      clientDataJSON: toB64(assertion.response.clientDataJSON),
      authenticatorData: toB64(assertion.response.authenticatorData),
      signature: toB64(assertion.response.signature),
      ...(await getLocation(staff.role)),
    });
    setToken(r.token);
    return r.user;
  } catch (e) {
    // The server no longer accepts this key (PIN or role changed): offer to set it up again.
    if (e.status === 401) localStorage.removeItem(KEY(staff.id));
    throw e;
  }
}
