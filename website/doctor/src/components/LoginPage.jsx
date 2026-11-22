import React, { useState } from 'react';
import { loginDoctor } from '../api';

export default function LoginPage({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your BMDC registration reference or clinician email.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await loginDoctor({
        registration_reference: identifier.trim(),
        password
      });
      if (res.doctor) {
        onLoginSuccess(res.doctor);
      }
    } catch (err) {
      setError(err.message || 'Clinician authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = (docRef) => {
    setIdentifier(docRef);
    setError(null);
    setLoading(true);
    loginDoctor({ registration_reference: docRef })
      .then(res => {
        if (res.doctor) onLoginSuccess(res.doctor);
      })
      .catch(err => {
        setError(err.message || 'Failed to sign in with demo clinician');
      })
      .finally(() => setLoading(false));
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 440, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 32, boxShadow: '0 4px 16px rgba(15,23,42,0.04)' }}>
        
        {/* Brand Header */}
        <div style={{ marginBottom: 24, textAlign: 'left' }}>
          <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b', fontWeight: 700 }}>
            Oralyn Health Network
          </div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 6px' }}>
            Doctor Clinical Workspace
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>
            Secure clinician portal for reviewing tele-consultation cases, ordering pathology tests, and signing digital prescriptions.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '10px 12px', color: '#991b1b', fontSize: '0.82rem', marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: 4 }}>
              BMDC Registration Reference / Doctor Email
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. BMDC-A-78491 or rafiqul"
              required
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
                color: '#0f172a',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: 4 }}>
              Security PIN / Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Optional or standard password"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
                color: '#0f172a',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '11px',
              background: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Verifying BMDC Registry...' : 'Sign In to Workspace'}
          </button>
        </form>

        {/* Quick Demo Access Bar */}
        <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px dashed #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 8 }}>
            Quick Demo Sign-In (Verified Clinicians):
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              type="button"
              onClick={() => handleQuickDemoLogin('BMDC-REG-48291')}
              disabled={loading}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                fontSize: '0.82rem',
                color: '#1e293b',
                cursor: 'pointer'
              }}
            >
              <strong>Dr. Rafiqul Islam, BDS</strong> <span style={{ color: '#64748b' }}>(BMDC-REG-48291 - Maxillofacial)</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoLogin('2207106')}
              disabled={loading}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                fontSize: '0.82rem',
                color: '#1e293b',
                cursor: 'pointer'
              }}
            >
              <strong>Md. Siam Kabir</strong> <span style={{ color: '#64748b' }}>(BMDC-2207106 - Neurosurgeon)</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoLogin('2207103')}
              disabled={loading}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '8px 10px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                fontSize: '0.82rem',
                color: '#1e293b',
                cursor: 'pointer'
              }}
            >
              <strong>Shawon</strong> <span style={{ color: '#64748b' }}>(BMDC-2207103 - Oral Clinician)</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
