import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  ShieldBan,
  ShieldCheck,
  RotateCcw,
  RefreshCw,
  Eye,
  FileText,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';

export default function PatientsPage() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientDetail, setPatientDetail] = useState(null);
  const [banReason, setBanReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadPatients = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPatients({
        status: statusFilter,
        search: searchQuery,
      });
      setPatients(data.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadPatients();
  };

  // Ban patient
  const openBanModal = (patient) => {
    setSelectedPatient(patient);
    setBanReason('');
    setBanModalOpen(true);
  };

  const handleBanSubmit = async () => {
    if (!selectedPatient) return;
    setActionLoading(true);
    try {
      await api.banPatient(selectedPatient.clerk_user_id, banReason);
      setBanModalOpen(false);
      loadPatients();
    } catch (err) {
      alert(`Failed to ban patient: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Unban patient
  const handleUnban = async (patient) => {
    if (!confirm(`Restore account access for patient ${patient.clerk_user_id}?`)) return;
    try {
      await api.unbanPatient(patient.clerk_user_id);
      loadPatients();
    } catch (err) {
      alert(`Failed to unban patient: ${err.message}`);
    }
  };

  // Detail / Screenings view
  const openDetail = async (patient) => {
    setSelectedPatient(patient);
    setDetailModalOpen(true);
    try {
      const full = await api.getPatient(patient.clerk_user_id);
      setPatientDetail(full);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <div className="card-table">
        <div className="table-header-bar">
          <div>
            <h2 className="table-title">Patient Directory ({patients.length})</h2>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              Monitor patient screening activity, review requests, and enforce safety bans.
            </p>
          </div>

          <div className="table-actions">
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Search Clerk User ID..."
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                <Search size={14} />
              </button>
            </form>

            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Patients</option>
              <option value="active">Active Only</option>
              <option value="banned">Banned Only</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ padding: '16px 24px', background: '#fee2e2', color: '#991b1b', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: '#64748b' }}>
            <RefreshCw size={22} className="spin" style={{ marginBottom: '8px' }} />
            <div>Loading patient records...</div>
          </div>
        ) : patients.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: '#64748b' }}>
            <Users size={32} style={{ marginBottom: '8px', opacity: 0.5 }} />
            <div>No patients found matching your search.</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Joined</th>
                <th>Screenings</th>
                <th>Review Requests</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.clerk_user_id}>
                  <td>
                    <div style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '13px' }}>
                      {p.clerk_user_id}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {new Date(p.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600 }}>{p.screenings_count}</span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: p.review_requests_count > 0 ? '#0284c7' : '#64748b' }}>
                      {p.review_requests_count}
                    </span>
                  </td>
                  <td>
                    {p.is_banned ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                        <span className="badge badge-banned">
                          <ShieldBan size={11} /> Banned
                        </span>
                        {p.banned_reason && (
                          <span style={{ fontSize: '11px', color: '#b91c1c' }}>
                            {p.banned_reason}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="badge badge-active">Active</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        title="View Screenings & History"
                        onClick={() => openDetail(p)}
                      >
                        <Eye size={13} /> Details
                      </button>

                      {p.is_banned ? (
                        <button
                          className="btn btn-success btn-sm"
                          title="Unban and Restore Access"
                          onClick={() => handleUnban(p)}
                        >
                          <RotateCcw size={13} /> Unban
                        </button>
                      ) : (
                        <button
                          className="btn btn-danger btn-sm"
                          title="Ban Patient Account"
                          onClick={() => openBanModal(p)}
                        >
                          <ShieldBan size={13} /> Ban
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Ban Patient Modal */}
      <Modal
        isOpen={banModalOpen}
        onClose={() => setBanModalOpen(false)}
        title="Ban Patient Profile"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setBanModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={handleBanSubmit}
              disabled={actionLoading}
            >
              {actionLoading ? 'Banning...' : 'Confirm Ban'}
            </button>
          </>
        }
      >
        <div style={{ marginBottom: '16px' }}>
          <p style={{ fontSize: '13px', color: '#64748b' }}>
            Banning patient <strong>{selectedPatient?.clerk_user_id}</strong> will immediately block
            them from creating new oral screenings and submitting doctor review requests.
          </p>
        </div>

        <div className="form-group">
          <label className="form-label">Ban Reason / Violation Note *</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Terms of Service violation / Image spam"
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
            required
          />
        </div>
      </Modal>

      {/* Patient Detail / Screenings Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setPatientDetail(null);
        }}
        title="Patient Screening Records"
        footer={
          <button className="btn btn-secondary" onClick={() => setDetailModalOpen(false)}>
            Close
          </button>
        }
      >
        {selectedPatient && (
          <div>
            <div style={{ marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Patient Subject:</div>
              <div style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'monospace' }}>
                {selectedPatient.clerk_user_id}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                Account Standing:{' '}
                {selectedPatient.is_banned ? (
                  <span style={{ color: '#ef4444', fontWeight: 600 }}>Banned</span>
                ) : (
                  <span style={{ color: '#10b981', fontWeight: 600 }}>Active</span>
                )}
              </div>
            </div>

            <h5 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>
              Screenings History ({patientDetail?.screenings?.length || 0})
            </h5>

            {patientDetail?.screenings?.length > 0 ? (
              <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Primary AI Finding</th>
                      <th>Status Guidance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientDetail.screenings.map((s) => {
                      const res = s.screening_results;
                      return (
                        <tr key={s.id}>
                          <td>{new Date(s.created_at).toLocaleDateString()}</td>
                          <td>
                            <span style={{ fontWeight: 600 }}>{res?.primary_prediction || 'Pending'}</span>
                            {res?.primary_score && (
                              <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '4px' }}>
                                ({(res.primary_score * 100).toFixed(1)}%)
                              </span>
                            )}
                          </td>
                          <td>{res?.screening_status || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: '#64748b' }}>No screenings found for this account.</p>
            )}

            <h5 style={{ fontSize: '14px', fontWeight: 600, marginTop: '16px', marginBottom: '8px' }}>
              Review Requests ({patientDetail?.review_requests?.length || 0})
            </h5>
            {patientDetail?.review_requests?.length > 0 ? (
              <div style={{ maxHeight: '140px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Request Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientDetail.review_requests.map((r) => (
                      <tr key={r.id}>
                        <td>{new Date(r.created_at).toLocaleDateString()}</td>
                        <td style={{ textTransform: 'capitalize' }}>{r.status.replace('_', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: '#64748b' }}>No review requests initiated.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
