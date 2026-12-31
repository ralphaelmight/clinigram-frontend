// Fingerprint / Face ID sign-in. The device keeps a private key that it only uses after its own
// biometric or screen-lock check, and the server checks the signature. Nothing that could sign
// anyone in is stored here, so signing out leaves nothing behind that can be copied and used.
import { api, setToken, saveDeviceTrust, getDeviceTrust } from "../api.js";

const PREFIX = "cg_bio_";
const key = (staffId) => PREFIX + staffId;

const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (text) => Uint8Array.from(atob(String(text).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function isBiometricAvailable() {
  try {
    return !!(window.PublicKeyCredential &&
      await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

export function getBioRecord(staffId) {
  try { return JSON.parse(localStorage.getItem(key(staffId)) || "null"); } catch { return null; }
}

export function removeBioEnrollment(staffId) {
  localStorage.removeItem(key(staffId));
}

// Earlier versions kept a usable sign-in token in these records. Remove them, token and all; people
// turn biometric sign-in on again after their next PIN sign-in.
export function purgeOldBioRecords() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(PREFIX)) continue;
      let record = null;
      try { record = JSON.parse(localStorage.getItem(k)); } catch { /* unreadable: remove */ }
      if (record?.v !== 2 || record.token) localStorage.removeItem(k);
    }
  } catch { /* storage unavailable */ }
}

export async function enrollBiometric(staffId, staffName) {
  const { challenge } = await api.post("/api/auth/passkey/register-options", {});
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: fromB64(challenge),
      rp: { name: "Clinigram FM", id: window.location.hostname },
      user: { id: new TextEncoder().encode(staffId), name: staffName, displayName: staffName },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
      timeout: 60000,
    },
  });
  await api.post("/api/auth/passkey/register", {
    id: cred.id,
    publicKey: toB64(cred.response.getPublicKey()),
    algorithm: cred.response.getPublicKeyAlgorithm(),
    clientDataJSON: toB64(cred.response.clientDataJSON),
    authenticatorData: toB64(cred.response.getAuthenticatorData()),
  });
  localStorage.setItem(key(staffId), JSON.stringify({ v: 2, credId: cred.id }));
}

// The server's challenge is fetched before the tap where possible: iPhones only open Face ID
// straight from a tap, not after a slow request.
const ready = new Map(); // staffId -> { at, promise }
export function prepareBiometric(staffId) {
  const known = ready.get(staffId);
  if (known && Date.now() - known.at < 4 * 60 * 1000) return;
  const promise = api.post("/api/auth/passkey/challenge", { staffId });
  promise.catch(() => ready.delete(staffId));
  ready.set(staffId, { at: Date.now(), promise });
}

// Signs in and returns the user. `locate` gives { lat, lng }, as for a PIN sign-in.
export async function signInWithBiometric(staffId, locate) {
  const record = getBioRecord(staffId);
  if (!record?.credId) throw new Error("No biometric enrolled");
  prepareBiometric(staffId);
  const { promise } = ready.get(staffId);
  try {
    const { challenge } = await promise;
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: fromB64(challenge),
        allowCredentials: [{ type: "public-key", id: fromB64(record.credId) }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    const r = await api.post("/api/auth/passkey/login", {
      staffId,
      id: assertion.id,
      clientDataJSON: toB64(assertion.response.clientDataJSON),
      authenticatorData: toB64(assertion.response.authenticatorData),
      signature: toB64(assertion.response.signature),
      trust: getDeviceTrust(),
      ...(await locate()),
    });
    setToken(r.token);
    saveDeviceTrust(r.trust);
    return r.user;
  } catch (e) {
    if (e.passkeyGone) removeBioEnrollment(staffId);
    throw e;
  } finally {
    ready.delete(staffId); // a challenge works once
    prepareBiometric(staffId);
  }
}
