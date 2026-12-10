/**
 * Delegate session bootstrap.
 *
 * When a system admin clicks "View Church" in the admin app, the backend
 * issues a short-lived JWT and opens the church-facing frontend with
 * ?delegateToken=xxx&churchId=yyy in the URL.
 *
 * This module runs before React mounts, stores the token as the normal
 * auth token (so the existing http interceptor picks it up), sets the
 * active church, and strips the sensitive params from the URL so they
 * don't leak into history, logs, or screenshots.
 *
 * The token is stored in sessionStorage (not localStorage) so it is
 * automatically cleared when the delegated tab is closed.
 */

const AUTH_TOKEN_KEY = "cckAuthToken";
const ACTIVE_CHURCH_KEY = "activeChurch";

// Decode a JWT payload without verifying the signature — the backend
// does that on every request. This is only a sanity gate so a crafted
// link can't inject an arbitrary token into a victim's session.
function decodePayload(token) {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64));
  } catch {
    return null;
  }
}

export function bootstrapDelegateSession() {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  const delegateToken = params.get("delegateToken");
  const churchId = params.get("churchId");

  if (!delegateToken || !churchId) return;

  // Reject anything that isn't a genuine, unexpired delegate token for
  // this church — an attacker can't mint these, so this blocks the
  // session-fixation vector where a link plants an attacker's token.
  const payload = decodePayload(delegateToken);
  const expired = !payload?.exp || payload.exp * 1000 <= Date.now();
  if (expired || payload?.delegate !== true || String(payload?.delegateChurch) !== String(churchId)) {
    params.delete("delegateToken");
    params.delete("churchId");
    const remaining = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (remaining ? `?${remaining}` : "") + window.location.hash);
    return;
  }

  // Store the delegated token in sessionStorage so it dies with the tab.
  sessionStorage.setItem(AUTH_TOKEN_KEY, delegateToken);
  localStorage.removeItem(AUTH_TOKEN_KEY);

  // Set the active church so the http interceptor sends x-active-church.
  localStorage.setItem(ACTIVE_CHURCH_KEY, churchId);

  // Mark this as a delegated session so the UI can show a banner / limit
  // features later if needed.
  sessionStorage.setItem("cckDelegateSession", "1");
  sessionStorage.setItem("cckDelegateChurch", churchId);

  // Strip the sensitive params from the URL.
  params.delete("delegateToken");
  params.delete("churchId");
  const remaining = params.toString();

  // Redirect to the dashboard (strip the delegate params from the URL
  // so they don't leak into history, logs, or screenshots).
  const targetPath = "/dashboard";
  const newUrl =
    targetPath + (remaining ? `?${remaining}` : "") + window.location.hash;

  window.history.replaceState({}, "", newUrl);
}

export function isDelegateSession() {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem("cckDelegateSession") === "1";
}

export function getDelegateChurchId() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("cckDelegateChurch") || null;
}

export function clearDelegateSession() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  sessionStorage.removeItem("cckDelegateSession");
  sessionStorage.removeItem("cckDelegateChurch");
  localStorage.removeItem(ACTIVE_CHURCH_KEY);
}
