// Fingerprint / Face ID sign-in. The server checks it; this device only remembers that it was set
// up.
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { api, setToken } from "../api.js";

const KEY = (staffId) => `cg_bio_${staffId}`;

export async function isBiometricAvailable() {
  try {
    return browserSupportsWebAuthn() && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

export function hasBiometric(staffId) {
  try { return JSON.parse(localStorage.getItem(KEY(staffId)) || "null")?.passkey === true; } catch { return false; }
}

export function forgetBiometric(staffId) {
  localStorage.removeItem(KEY(staffId));
}

// Tidy away records from the previous fingerprint sign-in.
export function clearOldBiometricTokens() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("cg_bio_"))
      .forEach((k) => {
        if (JSON.parse(localStorage.getItem(k) || "null")?.passkey !== true) localStorage.removeItem(k);
      });
  } catch { /* storage unavailable: nothing was kept */ }
}

// Fetched before the button is tapped, because some phones only show the fingerprint prompt
// straight after a tap. Needs the PIN that was just used to sign in.
export const prepareEnrolment = (pin) => api.post("/api/auth/passkey/register/options", { pin });

export async function finishEnrolment(staffId, { options, challengeToken }) {
  const response = await startRegistration({ optionsJSON: options });
  await api.post("/api/auth/passkey/register", { response, challengeToken });
  localStorage.setItem(KEY(staffId), JSON.stringify({ passkey: true }));
}

// Returns the signed-in user. `getLocation` is the same position check a PIN sign-in makes.
export async function biometricSignIn(staffId, getLocation) {
  try {
    const { options, challengeToken } = await api.post("/api/auth/passkey/login/options", { staffId });
    const response = await startAuthentication({ optionsJSON: options });
    const { lat, lng } = await getLocation();
    const r = await api.post("/api/auth/passkey/login", { staffId, response, challengeToken, lat, lng });
    setToken(r.token);
    return r.user;
  } catch (e) {
    if (e.status === 404) forgetBiometric(staffId); // the PIN changed, or it was never saved
    throw e;
  }
}
