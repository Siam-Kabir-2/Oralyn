const storageKey = 'oralyn.admin.verification';
const maxAgeMs = 15 * 60 * 1000;

export function readAdminVerification(sessionId, now = Date.now()) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey));
    if (!saved) return null;
    if (saved.sessionId === sessionId && sessionId &&
        typeof saved.proof === 'string' && saved.proof &&
        Number.isFinite(saved.expiresAt) && saved.expiresAt > now &&
        saved.expiresAt - now <= maxAgeMs) return saved;
    window.sessionStorage.removeItem(storageKey);
  } catch {
    clearAdminVerification();
  }
  return null;
}

export function saveAdminVerification(sessionId, response, now = Date.now()) {
  if (!sessionId || typeof response?.proof !== 'string' || !response.proof ||
      !Number.isFinite(response.expires_in) || response.expires_in <= 0) {
    throw new Error('The authenticator session was unavailable. Try a new code.');
  }
  const verification = {
    sessionId,
    proof: response.proof,
    expiresAt: now + Math.min(response.expires_in * 1000, maxAgeMs),
  };
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(verification));
  } catch {
    // The current page can still use the proof if browser storage is blocked.
  }
  return verification;
}

export function clearAdminVerification(verification) {
  try {
    if (verification) {
      const saved = JSON.parse(window.sessionStorage.getItem(storageKey));
      if (saved?.sessionId !== verification.sessionId || saved.proof !== verification.proof) return;
    }
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Storage can be disabled by the browser.
  }
}
