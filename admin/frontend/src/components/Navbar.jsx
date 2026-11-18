import React, { useState, useEffect } from 'react';
import { Shield, Clock, LogOut, AlertTriangle } from 'lucide-react';

export default function Navbar({ title, onLogout, expiresAt }) {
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

  const timerColor = isLowTime ? '#ef4444' : isMediumTime ? '#d97706' : '#0284c7';
  const timerBg = isLowTime ? '#fee2e2' : isMediumTime ? '#fef3c7' : '#e0f2fe';
  const timerBorder = isLowTime ? '#fca5a5' : isMediumTime ? '#fde68a' : '#bae6fd';

  return (
    <header className="top-navbar">
      <h1 className="page-title">{title}</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        {/* Operator Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b' }}>
          <Shield size={15} color="#0284c7" />
          <span>Operator: <strong>Superadmin</strong></span>
        </div>

        {/* 15-Minute Session Countdown Timer at Top-Right */}
        <div
          title={`Session expires automatically after 15 minutes. ${timeFormatted} remaining.`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: timerBg,
            border: `1px solid ${timerBorder}`,
            borderRadius: '20px',
            padding: '5px 12px',
            fontSize: '12px',
            fontWeight: 700,
            color: timerColor,
            transition: 'all 0.3s ease',
            boxShadow: isLowTime ? '0 0 10px rgba(239, 68, 68, 0.4)' : 'none',
          }}
        >
          {isLowTime ? (
            <AlertTriangle size={14} className="spin-fast" color="#ef4444" />
          ) : (
            <Clock size={14} color={timerColor} />
          )}
          <span>Session: <span style={{ fontFamily: 'monospace', letterSpacing: '0.5px' }}>{timeFormatted}</span></span>
        </div>

        {/* Logout Button */}
        <button
          onClick={() => onLogout && onLogout()}
          title="Sign out of Super Admin Portal"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: 600,
            color: '#475569',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#fee2e2';
            e.currentTarget.style.color = '#b91c1c';
            e.currentTarget.style.borderColor = '#fca5a5';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#f1f5f9';
            e.currentTarget.style.color = '#475569';
            e.currentTarget.style.borderColor = '#cbd5e1';
          }}
        >
          <LogOut size={13} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
