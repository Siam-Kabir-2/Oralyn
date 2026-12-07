import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearAdminVerification,
  readAdminVerification,
  saveAdminVerification,
} from '../src/admin-session.js';

test('Admin verification survives refresh for the same Clerk session until expiry', (t) => {
  const values = new Map();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    } },
  });
  t.after(() => { delete globalThis.window; });

  const now = 1000;
  const proof = { proof: 'synthetic-proof', expires_in: 900 };
  const first = saveAdminVerification('session-a', proof, now);
  assert.deepEqual(readAdminVerification('session-a', now + 30_000), first);
  assert.equal(readAdminVerification('session-a', first.expiresAt), null);
  assert.equal(values.size, 0);

  saveAdminVerification('session-a', proof, now);
  assert.equal(readAdminVerification('session-b', now), null);
  assert.equal(values.size, 0);

  const replacement = saveAdminVerification('session-b', { ...proof, proof: 'new-proof' }, now);
  clearAdminVerification(first);
  assert.deepEqual(readAdminVerification('session-b', now), replacement);
  clearAdminVerification(replacement);
  assert.equal(values.size, 0);
});
