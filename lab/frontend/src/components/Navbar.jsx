import React from 'react';
import { Microscope, UserCheck, Activity } from 'lucide-react';

export default function Navbar({ activeTab }) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <header className="top-navbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
          {activeTab === 'queue' && 'Active Specimen & Testing Queue'}
          {activeTab === 'catalog' && 'Oral Pathology Test Catalog & Turnaround'}
          {activeTab === 'completed' && 'Pathology Reports Archive'}
        </span>
        <span className="badge badge-in_analysis" style={{ fontSize: '0.7rem' }}>
          <Activity size={12} />
          Lab Terminal Live
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{today}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderLeft: '1px solid var(--border-color)', paddingLeft: '16px' }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#ccfbf1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
            <Microscope size={16} />
          </div>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Senior Pathologist</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Oral Pathology Division</div>
          </div>
        </div>
      </div>
    </header>
  );
}
