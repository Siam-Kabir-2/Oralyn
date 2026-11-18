import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  QrCode,
  Copy,
  Check,
  AlertCircle,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api, setAdminSession } from '../api';

export default function LoginScreen({ onLoginSuccess, initialError }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || null);
  const [setupInfo, setSetupInfo] = useState(null);
  const [showSetup, setShowSetup] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Fetch setup information (QR code & secret key) on mount
    api.getAuthSetup()
      .then((data) => setSetupInfo(data))
      .catch((err) => console.error('Failed to load TOTP setup:', err));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanCode = code.replace(/\s+/g, '').trim();
    if (!cleanCode) {
      setError('Please enter the 6-digit code from Google Authenticator.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.login(cleanCode);
      setAdminSession(res.token, res.expires_at_timestamp);
      onLoginSuccess(res);
    } catch (err) {
      setError(err.message || 'Verification failed. Please check your authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopySecret = () => {
    if (setupInfo?.secret) {
      navigator.clipboard.writeText(setupInfo.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        color: '#f8fafc',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: 'rgba(30, 41, 59, 0.95)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '18px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          padding: '36px 32px',
        }}
      >
        {/* Header Branding */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              borderRadius: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 10px 25px -5px rgba(2, 132, 199, 0.4)',
            }}
          >
            <ShieldCheck size={34} color="#ffffff" />
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
            Oralyn Super Admin
          </h2>
          <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px' }}>
            Time-based One-Time Password (Google Authenticator)
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '10px',
              padding: '4px 10px',
              background: 'rgba(2, 132, 199, 0.15)',
              border: '1px solid rgba(2, 132, 199, 0.3)',
              borderRadius: '20px',
              fontSize: '11px',
              color: '#38bdf8',
            }}
          >
            <Clock size={12} />
            <span>Strict 15-Minute Session Limit</span>
          </div>
        </div>

        {error && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
              padding: '12px 14px',
              borderRadius: '10px',
              fontSize: '12px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '20px' }}>
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                color: '#cbd5e1',
                marginBottom: '8px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Enter 6-Digit Authenticator Code
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              placeholder="000 000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
              style={{
                width: '100%',
                padding: '14px 16px',
                fontSize: '26px',
                fontWeight: 700,
                letterSpacing: '10px',
                textAlign: 'center',
                background: '#0f172a',
                border: '2px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                color: '#ffffff',
                outline: 'none',
                transition: 'border-color 0.2s',
                fontFamily: 'monospace',
                boxSizing: 'border-box',
              }}
              onFocus={(e) => (e.target.style.borderColor = '#0284c7')}
              onBlur={(e) => (e.target.style.borderColor = 'rgba(255, 255, 255, 0.12)')}
            />
          </div>

          <button
            type="submit"
            disabled={loading || code.length < 6}
            style={{
              width: '100%',
              padding: '13px',
              background: code.length === 6 ? '#0284c7' : '#334155',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: 700,
              cursor: code.length === 6 ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              transition: 'background 0.2s',
            }}
          >
            <KeyRound size={16} />
            {loading ? 'Verifying Code...' : 'Authenticate & Enter'}
          </button>
        </form>

        {/* Authenticator Setup Accordion */}
        <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <button
            type="button"
            onClick={() => setShowSetup(!showSetup)}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              padding: '6px 0',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <QrCode size={14} color="#38bdf8" />
              <strong>Google Authenticator Setup / QR Code</strong>
            </span>
            {showSetup ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showSetup && setupInfo && (
            <div
              style={{
                marginTop: '16px',
                background: '#0f172a',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                textAlign: 'center',
              }}
            >
              <p style={{ fontSize: '11px', color: '#94a3b8', margin: '0 0 12px' }}>
                Scan this QR code with <strong>Google Authenticator</strong> on your phone:
              </p>

              {setupInfo.qr_code && (
                <div
                  style={{
                    display: 'inline-block',
                    background: '#ffffff',
                    padding: '10px',
                    borderRadius: '10px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                    marginBottom: '14px',
                  }}
                >
                  <img
                    src={setupInfo.qr_code}
                    alt="Google Authenticator QR Code"
                    style={{ width: '180px', height: '180px', display: 'block' }}
                  />
                </div>
              )}

              <div style={{ textAlign: 'left', marginTop: '10px' }}>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>
                  Or enter setup key manually:
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#1e293b',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <code style={{ fontSize: '12px', color: '#38bdf8', letterSpacing: '1px', wordBreak: 'break-all' }}>
                    {setupInfo.formatted_secret}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    style={{
                      background: copied ? '#059669' : '#334155',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#ffffff',
                      padding: '4px 8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginLeft: '8px',
                      flexShrink: 0,
                    }}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div
                style={{
                  fontSize: '11px',
                  color: '#64748b',
                  marginTop: '14px',
                  textAlign: 'left',
                  lineHeight: '1.5',
                }}
              >
                1. Open Google Authenticator → tap <strong>+</strong>.<br />
                2. Select <strong>Scan a QR code</strong> or <strong>Enter a setup key</strong>.<br />
                3. The app will generate 6-digit codes every 30 seconds.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}