import React from 'react';
import { Sparkles, User, Users, FileText, Stethoscope } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, currentPatient, patients, onSelectPatient, activeCasesCount }) {
  return (
    <nav className="navbar">
      <div className="brand-section">
        <div className="brand-icon">
          <Sparkles size={24} />
        </div>
        <div>
          <div className="brand-title">Oralyn Care</div>
          <div className="brand-subtitle">AI Screening & Clinical Tele-Consultations</div>
        </div>
      </div>

      <div className="nav-links">
        <button
          className={`nav-item ${activeTab === 'screening' ? 'active' : ''}`}
          onClick={() => setActiveTab('screening')}
        >
          <Sparkles size={16} />
          <span>AI Oral Screening</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'doctors' ? 'active' : ''}`}
          onClick={() => setActiveTab('doctors')}
        >
          <Stethoscope size={16} />
          <span>Consult a Doctor</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'consultations' ? 'active' : ''}`}
          onClick={() => setActiveTab('consultations')}
        >
          <FileText size={16} />
          <span>My Consultations & Rx</span>
          {activeCasesCount > 0 && (
            <span className="badge badge-info" style={{ marginLeft: 4 }}>
              {activeCasesCount}
            </span>
          )}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="patient-profile-box">
          <div className="patient-avatar">
            {currentPatient?.display_name ? currentPatient.display_name.charAt(0).toUpperCase() : 'P'}
          </div>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
              <select
                value={currentPatient?.clerk_user_id || ''}
                onChange={(e) => {
                  const pat = patients.find(p => p.clerk_user_id === e.target.value);
                  if (pat) onSelectPatient(pat);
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
                {patients.map(p => (
                  <option key={p.clerk_user_id} value={p.clerk_user_id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {currentPatient?.verified_email || 'patient@oralyn.health'}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
