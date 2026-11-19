import React from 'react';
import { Stethoscope, FileText, Wallet, UserCheck, ShieldCheck } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, currentDoctor, doctors, onSelectDoctor, earnings }) {
  return (
    <nav className="navbar">
      <div className="brand-section">
        <div className="brand-icon">
          <Stethoscope size={24} />
        </div>
        <div>
          <div className="brand-title">Oralyn Doctor Workspace</div>
          <div className="brand-subtitle">Clinical Decision Support & Tele-Diagnostics</div>
        </div>
      </div>

      <div className="nav-links">
        <button
          className={`nav-item ${activeTab === 'cases' ? 'active' : ''}`}
          onClick={() => setActiveTab('cases')}
        >
          <FileText size={17} />
          <span>Assigned Cases</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'earnings' ? 'active' : ''}`}
          onClick={() => setActiveTab('earnings')}
        >
          <Wallet size={17} />
          <span>Earnings & Payouts</span>
          {earnings?.due_amount > 0 && (
            <span className="badge badge-success" style={{ marginLeft: 4 }}>
              ৳{earnings.due_amount}
            </span>
          )}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="doctor-profile-box">
          <div className="doctor-avatar">
            {currentDoctor?.display_name ? currentDoctor.display_name.charAt(0).toUpperCase() : 'D'}
          </div>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 4 }}>
              <select
                value={currentDoctor?.clerk_user_id || ''}
                onChange={(e) => {
                  const doc = doctors.find(d => d.clerk_user_id === e.target.value);
                  if (doc) onSelectDoctor(doc);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  color: '#0f172a',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {doctors.map(d => (
                  <option key={d.clerk_user_id} value={d.clerk_user_id}>
                    {d.display_name} ({d.specialization})
                  </option>
                ))}
              </select>
              <ShieldCheck size={14} color="#0284c7" />
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              Fee: ৳{currentDoctor?.consultation_fee || 500} • 80% Share
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
