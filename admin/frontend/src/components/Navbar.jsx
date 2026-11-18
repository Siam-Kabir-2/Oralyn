import React, { useState, useEffect } from 'react';
import { Clock, LogOut, KeyRound } from 'lucide-react';
import AuthenticatorSetupModal from './AuthenticatorSetupModal';

export default function Navbar({ title, onLogout, expiresAt }) {
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (!expiresAt) return 15 * 60;
    return Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!expiresAt) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setRemainingSeconds(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        if (onLogout) {
          onLogout('Your 15-minute Super Admin session has expired. Please log in again.');
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, onLogout]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isLowTime = remainingSeconds <= 120; // under 2 minutes
  const isMediumTime = remainingSeconds <= 300; // under 5 minutes

  const timerColor = isLowTime ? '#b91c1c' : isMediumTime ? '#b45309' : '#0369a1';
  const timerBg = isLowTime ? '#fef2f2' : isMediumTime ? '#fffbeb' : '#f0f9ff';
  const timerBorder = isLowTime ? '#fecaca' : isMediumTime ? '#fde68a' : '#bae6fd';

  return (
    <>
      <header className="top-navbar">
        <h1 className="page-title">{title}</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Authenticator Setup Button inside Admin Panel */}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSetupModalOpen(true)}
            title="Set up or view Google Authenticator QR Code & Key"
          >
            <KeyRound size={13} />
            <span>Authenticator App</span>
          </button>

          {/* 15-Minute Session Countdown Timer at Top-Right */}
          <div
            title={`Session expires automatically after 15 minutes. ${timeFormatted} remaining.`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: timerBg,
              border: `1px solid ${timerBorder}`,
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '12px',
              fontWeight: 600,
              color: timerColor,
            }}
          >
            <Clock size={13} color={timerColor} />
            <span>Session: <span style={{ fontFamily: 'monospace' }}>{timeFormatted}</span></span>
          </div>

          {/* Logout Button */}
          <button
            onClick={() => onLogout && onLogout()}
            title="Sign out of Super Admin Portal"
            className="btn btn-secondary btn-sm"
          >
            <LogOut size={13} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Authenticator App Setup Modal */}
      <AuthenticatorSetupModal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
      />
    </>
  );
}