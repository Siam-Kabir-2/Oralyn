import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from '@phosphor-icons/react';
import { createApi } from './api';
import { clearAdminVerification, readAdminVerification, saveAdminVerification } from './admin-session';
import { ResourceStatus, useResource } from './resources';
import { AccessPage } from './site';

export default function AdminAuthenticator({ api, apiOrigin, getToken, sessionId, account, accountControl, children }) {
  const [verification, setVerification] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const adminApi = useMemo(() => createApi(apiOrigin, getToken, fetch, {
    adminProof: verification?.proof,
    onAdminLock: () => {
      clearAdminVerification(verification);
      setVerification((current) => current === verification ? null : current);
    },
  }), [apiOrigin, getToken, verification]);
  const status = useResource(api.adminAuthenticator);

  useEffect(() => {
    setVerification(readAdminVerification(sessionId));
    setRestoring(false);
  }, [sessionId]);

  useEffect(() => {
    if (!verification) return;
    const timeout = setTimeout(() => {
      clearAdminVerification(verification);
      setVerification((current) => current === verification ? null : current);
    }, Math.max(0, verification.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [verification]);

  async function begin() {
    setBusy(true);
    setError('');
    try {
      setSetup(await api.beginAdminAuthenticator());
    } catch (failure) {
      if (failure.code === 'admin_totp_state_changed') status.reload();
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code) || busy) return;
    setBusy(true);
    setError('');
    try {
      const proof = await api.verifyAdminAuthenticator(setup ? { code, ticket: setup.ticket } : { code });
      setSetup(null);
      setVerification(saveAdminVerification(sessionId, proof));
      status.reload();
    } catch (failure) {
      if (['admin_totp_setup_expired', 'admin_totp_state_changed'].includes(failure.code)) {
        setSetup(null);
        status.reload();
      }
      setError(failure.message);
    } finally {
      setCode('');
      setBusy(false);
    }
  }

  if (restoring) return <p className="route-loading" role="status">Checking admin session…</p>;
  if (verification?.sessionId === sessionId && verification?.proof &&
      verification.expiresAt > Date.now()) return children(adminApi);

  return <AccessPage role="admin" account={account}>
    <div className="stack admin-authenticator">
      <div className="heading-with-icon">
        <span className="icon-tile"><ShieldCheck aria-hidden="true" /></span>
        <h2>{status.data?.enrolled ? 'Verify your authenticator' : 'Admin authenticator'}</h2>
      </div>
      <ResourceStatus resource={status} loading="Checking authenticator setup…" />
      {status.data && !status.data.enrolled && !setup && <>
        <p className="muted">Set up Google Authenticator or a compatible app for your Admin account.</p>
        <button className="primary" type="button" onClick={begin} disabled={busy}>Set up authenticator</button>
      </>}
      {setup && <div className="stack">
        <p>Scan this QR code with your authenticator app.</p>
        <img className="authenticator-qr" src={`data:image/png;base64,${setup.qr_png}`} alt="Authenticator setup QR code" />
        <details><summary>Enter setup key manually</summary><code>{setup.manual_key}</code></details>
      </div>}
      {(setup || status.data?.enrolled) && <form className="stack" onSubmit={submit}>
        <label className="review-field" htmlFor="admin-authenticator-code">6-digit code</label>
        <input id="admin-authenticator-code" type="text" inputMode="numeric" autoComplete="one-time-code"
          pattern="[0-9]{6}" required maxLength={6} value={code} disabled={busy}
          onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, ''))} />
        <button className="primary" type="submit" disabled={busy || code.length !== 6}>
          {busy ? 'Verifying…' : 'Verify and continue'}
        </button>
      </form>}
      {error && <p className="notice" role="alert">{error}</p>}
      {accountControl}
    </div>
  </AccessPage>;
}
