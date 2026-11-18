import React from 'react';
import { LayoutDashboard, UserCheck, Users, CreditCard, Activity } from 'lucide-react';

export default function Sidebar({ activeTab, onTabChange }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand-badge">O</div>
        <div>
          <div className="brand-title">Oralyn Admin</div>
          <div className="brand-subtitle">Clinical Portal</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <button
          className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => onTabChange('dashboard')}
        >
          <LayoutDashboard size={18} />
          <span>Overview</span>
        </button>

        <button
          className={`nav-link ${activeTab === 'doctors' ? 'active' : ''}`}
          onClick={() => onTabChange('doctors')}
        >
          <UserCheck size={18} />
          <span>Doctor Management</span>
        </button>

        <button
          className={`nav-link ${activeTab === 'patients' ? 'active' : ''}`}
          onClick={() => onTabChange('patients')}
        >
          <Users size={18} />
          <span>Patient Management</span>
        </button>

        <button
          className={`nav-link ${activeTab === 'financial' ? 'active' : ''}`}
          onClick={() => onTabChange('financial')}
        >
          <CreditCard size={18} />
          <span>Financial Ledger</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Activity size={14} color="#10b981" />
          <span>Connected to Supabase</span>
        </div>
        <span style={{ fontSize: '11px', color: '#64748b' }}>Oralyn Platform v1.6.0</span>
      </div>
    </aside>
  );
}
