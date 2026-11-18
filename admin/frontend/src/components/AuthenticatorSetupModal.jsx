import React, { useState, useEffect } from 'react';
import { QrCode, Copy, Check, RefreshCw, KeyRound } from 'lucide-react';
import Modal from './Modal';
import { api } from '../api';

export default function AuthenticatorSetupModal({ isOpen, onClose }) {
  const [setupInfo, setSetupInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError(null);
      api.getAuthSetup()
        .then((data) => setSetupInfo(data))
        .catch((err) => setError(err.message || 'Failed to load authenticator setup'))
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  const handleCopySecret = () => {
    if (setupInfo?.secret) {
      navigator.clipboard.writeText(setupInfo.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Set up Authenticator App (2FA)"
      footer={
        <button className="btn btn-primary btn-sm" onClick={onClose}>
          Done
        </button>
      }
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '36px 0', color: '#64748b' }}>
          <RefreshCw size={22} className="spin" style={{ marginBottom: '8px' }} />
          <div>Generating authenticator setup...</div>
        </div>
      ) : error ? (
        <div style={{ padding: '16px', background: '#fef2f2', color: '#991b1b', borderRadius: '8px', fontSize: '13px' }}>
          {error}
        </div>
      ) : (
        <div>
          <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px', lineHeight: 1.5 }}>
            Link Google Authenticator or any TOTP-compatible app to generate 6-digit login codes.
          </p>

          {/* QR Code Card */}
          <div
            style={{
              textAlign: 'center',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '20px',
              marginBottom: '18px',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '12px' }}>
              Scan with Google Authenticator
            </div>

            {setupInfo?.qr_code && (
              <div
                style={{
                  display: 'inline-block',
                  backgroundColor: '#ffffff',
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                }}
              >
                <img
                  src={setupInfo.qr_code}
                  alt="Google Authenticator QR Code"
                  style={{ width: '180px', height: '180px', display: 'block' }}
                />
              </div>
            )}
          </div>

          {/* Manual Entry Key */}
          <div style={{ marginBottom: '18px' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
              Or enter setup key manually:
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '8px 12px',
              }}
            >
              <code style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', fontFamily: 'monospace', letterSpacing: '0.5px' }}>
                {setupInfo?.formatted_secret}
              </code>
              <button
                type="button"
                onClick={handleCopySecret}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 10px', fontSize: '12px' }}
              >
                {copied ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy Key'}</span>
              </button>
            </div>
          </div>

          {/* Steps */}
          <div
            style={{
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              borderRadius: '8px',
              padding: '12px 14px',
              fontSize: '12px',
              color: '#0369a1',
              lineHeight: 1.6,
            }}
          >
            <strong>Steps:</strong>
            <ol style={{ paddingLeft: '18px', margin: '4px 0 0' }}>
              <li>Open Google Authenticator on your mobile device.</li>
              <li>Tap the <strong>+</strong> button and select <strong>Scan a QR code</strong> or <strong>Enter a setup key</strong>.</li>
              <li>Each session remains active for 15 minutes once verified.</li>
            </ol>
          </div>
        </div>
      )}
    </Modal>
  );
}