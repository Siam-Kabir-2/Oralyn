import React, { useState, useEffect } from 'react';
import { UserCheck, Clock, AlertTriangle, Users, ShieldBan, FileText, Stethoscope, RefreshCw } from 'lucide-react';
import { api } from '../api';
import StatCard from '../components/StatCard';

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading && !stats) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>
        <RefreshCw size={28} className="spin" style={{ marginBottom: '12px' }} />
        <div>Loading dashboard statistics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px', background: '#fee2e2', borderRadius: '12px', color: '#991b1b' }}>
        <strong>Error:</strong> {error}
        <div style={{ marginTop: '12px' }}>
          <button className="btn btn-secondary btn-sm" onClick={loadStats}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Clinical System Summary</h2>
          <p style={{ fontSize: '13px', color: '#64748b' }}>Real-time overview of practitioners, patients, and screening activity.</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={loadStats}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Registered Doctors"
          value={stats?.doctors?.total || 0}
          icon={Stethoscope}
          color="#0284c7"
          bg="#e0f2fe"
        />
        <StatCard
          label="Pending Applications"
          value={stats?.doctors?.pending || 0}
          icon={Clock}
          color="#f59e0b"
          bg="#fef3c7"
        />
        <StatCard
          label="Suspended Doctors"
          value={stats?.doctors?.suspended || 0}
          icon={AlertTriangle}
          color="#ef4444"
          bg="#fee2e2"
        />
        <StatCard
          label="Total Patients"
          value={stats?.patients?.total || 0}
          icon={Users}
          color="#10b981"
          bg="#d1fae5"
        />
        <StatCard
          label="Banned Patient Accounts"
          value={stats?.patients?.banned || 0}
          icon={ShieldBan}
          color="#dc2626"
          bg="#fee2e2"
        />
        <StatCard
          label="Total AI Screenings"
          value={stats?.clinical?.total_screenings || 0}
          icon={FileText}
          color="#8b5cf6"
          bg="#ede9fe"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        <div className="card-table" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px' }}>Doctor Verification Queue</h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
            {stats?.doctors?.pending > 0
              ? `There are ${stats.doctors.pending} doctor applications awaiting license verification and credentials approval.`
              : 'All doctor applications are currently reviewed.'}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => onNavigate('doctors')}
          >
            Manage Doctors &rarr;
          </button>
        </div>

        <div className="card-table" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px' }}>Patient Access Oversight</h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
            {stats?.patients?.banned > 0
              ? `${stats.patients.banned} patient profile(s) are currently banned from requesting reviews and saving screenings.`
              : 'No patient accounts are currently banned.'}
          </p>
          <button
            className="btn btn-secondary"
            onClick={() => onNavigate('patients')}
          >
            Manage Patients &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
