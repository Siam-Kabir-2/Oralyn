import React from 'react';

export default function Navbar({ activeTab, setActiveTab, currentPatient, onLogout, activeCasesCount }) {
  return (
    <nav className="navbar" style={{ borderBottom: '1px solid #e2e8f0', background: '#ffffff', padding: '12px 24px' }}>
      <div className="brand-section">
        <div>
          <div className="brand-title" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Oralyn Patient Portal
          </div>
          <div className="brand-subtitle" style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Clinical Screening & Telemedicine
          </div>
        </div>
      </div>

      <div className="nav-links">
        <button
          className={`nav-item ${activeTab === 'screening' ? 'active' : ''}`}
          onClick={() => setActiveTab('screening')}
        >
          <span>Oral Lesion Screening</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'doctors' ? 'active' : ''}`}
          onClick={() => setActiveTab('doctors')}
        >
          <span>Consult a Specialist</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'consultations' ? 'active' : ''}`}
          onClick={() => setActiveTab('consultations')}
        >
          <span>My Cases & Prescriptions</span>
          {activeCasesCount > 0 && (
            <span className="badge badge-info" style={{ marginLeft: 6, fontSize: '0.72rem' }}>
              {activeCasesCount}
            </span>
          )}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
            {currentPatient?.display_name || 'Patient'}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {currentPatient?.verified_email || 'patient@oralyn.health'}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          style={{
            padding: '6px 12px',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#475569',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            borderRadius: 6,
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
          title="Sign out of patient portal"
        >
          Sign Out
        </button>
      </div>
    </nav>
  );
}
