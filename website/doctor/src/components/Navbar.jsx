import React from 'react';

export default function Navbar({ activeTab, setActiveTab, currentDoctor, onLogout, earnings }) {
  return (
    <nav className="navbar" style={{ borderBottom: '1px solid #e2e8f0', background: '#ffffff', padding: '12px 24px' }}>
      <div className="brand-section">
        <div>
          <div className="brand-title" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Oralyn Doctor Workspace
          </div>
          <div className="brand-subtitle" style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Clinical Tele-Diagnostics & Decision Support
          </div>
        </div>
      </div>

      <div className="nav-links">
        <button
          className={`nav-item ${activeTab === 'cases' ? 'active' : ''}`}
          onClick={() => setActiveTab('cases')}
        >
          <span>Assigned Cases</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'earnings' ? 'active' : ''}`}
          onClick={() => setActiveTab('earnings')}
        >
          <span>Earnings & Payouts</span>
          {earnings?.due_amount > 0 && (
            <span className="badge badge-success" style={{ marginLeft: 6, fontSize: '0.72rem' }}>
              Due: ৳{earnings.due_amount}
            </span>
          )}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
            {currentDoctor?.display_name || 'Dr. Specialist'}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {currentDoctor?.specialization || 'Oral Specialist'} • {currentDoctor?.registration_reference || 'BMDC Verified'}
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
          title="Sign out of doctor workspace"
        >
          Sign Out
        </button>
      </div>
    </nav>
  );
}
