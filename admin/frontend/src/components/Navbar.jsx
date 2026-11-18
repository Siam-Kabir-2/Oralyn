import React from 'react';
import { Shield, Sparkles } from 'lucide-react';

export default function Navbar({ title }) {
  return (
    <header className="top-navbar">
      <h1 className="page-title">{title}</h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#64748b' }}>
          <Shield size={16} color="#0284c7" />
          <span>Operator Mode: <strong>Superadmin</strong></span>
        </div>
      </div>
    </header>
  );
}
