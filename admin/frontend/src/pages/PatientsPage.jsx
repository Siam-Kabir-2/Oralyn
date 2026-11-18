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
  Mail,
  Phone,
  Trash2,
  Clock,
  CheckCircle2,
  ExternalLink,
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
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientDetail, setPatientDetail] = useState(null);

  // Form states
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

  // Open Details Modal
  const openDetail = async (patient) => {
    setSelectedPatient(patient);
    setDetailModalOpen(true);
    try {
      const full = await api.getPatient(patient.clerk_user_id);
      setPatientDetail(full);
    } catch (err) {
      console.error('Failed to load patient detail:', err);
    }
  };

  // Open Delete Modal
  const openDelete = (patient) => {
    setSelectedPatient(patient);
    setDeleteModalOpen(true);
  };

  // Handle Delete Submit
  const handleDeleteSubmit = async () => {
    if (!selectedPatient) return;
    setActionLoading(true);
    try {
      await api.deletePatient(selectedPatient.clerk_user_id);
      setDeleteModalOpen(false);
      if (detailModalOpen) setDetailModalOpen(false);
      loadPatients();
    } catch (err) {
      alert(`Failed to delete patient: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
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
    if (!confirm(`Restore active account access for patient ${patient.display_name || patient.clerk_user_id}?`)) return;
    try {
      await api.unbanPatient(patient.clerk_user_id);
      loadPatients();
    } catch (err) {
      alert(`Failed to unban patient: ${err.message}`);
    }
  };

  return (
    <div>
      <div className="card-table">
        <div className="table-header-bar">
          <div>
            <h2 className="table-title">Patient Directory ({patients.length})</h2>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              Patient identities are managed by Clerk. Inspect screening activity, review requests, and enforce safety bans.
            </p>
          </div>

          <div className="table-actions">
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Search Clerk User ID..."
                className="search-input"
                style={{ width: '260px' }}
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
                <th>Patient Identity (Clerk)</th>
                <th>Contact (Email / Phone)</th>
                <th>Joined</th>
                <th>Screenings</th>
                <th>Reviews</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.clerk_user_id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {p.avatar_url ? (
                        <img
                          src={p.avatar_url}
                          alt="Avatar"
                          style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: '#e0f2fe',
                            color: '#0284c7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '12px',
                            fontWeight: 700,
                          }}
                        >
                          {(p.display_name || 'P').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div style={{ fontWeight: 600 }}>{p.display_name}</div>
                        <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                          {p.clerk_user_id}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: '12px' }}>
                      {p.email ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Mail size={12} color="#0284c7" />
                          <span>{p.email}</span>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>
                          {p.clerk_connected ? 'No email linked' : 'Managed in Clerk'}
                        </span>
                      )}
                    </div>
                    {p.phone && (
                      <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                        <Phone size={11} color="#64748b" />
                        <span>{p.phone}</span>
                      </div>
                    )}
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
                        title="View Full Details & Screenings"
                        onClick={() => openDetail(p)}
                      >
                        <Eye size={13} /> Details
                      </button>

                      {p.is_banned ? (
                        <button
                          className="btn btn-success btn-sm"
                          title="Unban Patient"
                          onClick={() => handleUnban(p)}
                        >
                          <RotateCcw size={13} /> Unban
                        </button>
                      ) : (
                        <button
                          className="btn btn-warning btn-sm"
                          title="Ban Account"
                          onClick={() => openBanModal(p)}
                        >
                          <ShieldBan size={13} /> Ban
                        </button>
                      )}

                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#ef4444' }}
                        title="Remove Patient Account"
                        onClick={() => openDelete(p)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Full Patient Details Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setPatientDetail(null);
        }}
        title="Patient Identity & Screening History"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <button
              className="btn btn-secondary btn-sm"
              style={{ color: '#ef4444' }}
              onClick={() => {
                setDetailModalOpen(false);
                openDelete(selectedPatient);
              }}
            >
              <Trash2 size={13} /> Remove Patient
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setDetailModalOpen(false)}>
              Close
            </button>
          </div>
        }
      >
        {selectedPatient && (
          <div>
            {/* Header / Identity info */}
            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {patientDetail?.profile?.avatar_url ? (
                    <img
                      src={patientDetail.profile.avatar_url}
                      alt="Avatar"
                      style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        background: '#e0f2fe',
                        color: '#0284c7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '16px',
                        fontWeight: 700,
                      }}
                    >
                      {(patientDetail?.profile?.display_name || selectedPatient.display_name || 'P').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h4 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                      {patientDetail?.profile?.display_name || selectedPatient.display_name}
                    </h4>
                    <p style={{ fontSize: '11px', fontFamily: 'monospace', color: '#64748b' }}>
                      {selectedPatient.clerk_user_id}
                    </p>
                  </div>
                </div>
                <div>
                  {selectedPatient.is_banned ? (
                    <span className="badge badge-banned"><ShieldBan size={12} /> Banned</span>
                  ) : (
                    <span className="badge badge-active"><CheckCircle2 size={12} /> Active</span>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px', fontSize: '13px' }}>
                <div>
                  <strong>Email:</strong>{' '}
                  {patientDetail?.profile?.email || selectedPatient.email || (
                    <span style={{ color: '#94a3b8' }}>Managed in Clerk</span>
                  )}
                </div>
                <div>
                  <strong>Phone:</strong>{' '}
                  {patientDetail?.profile?.phone || selectedPatient.phone || (
                    <span style={{ color: '#94a3b8' }}>Not provided</span>
                  )}
                </div>
                <div>
                  <strong>Registered:</strong> {new Date(selectedPatient.created_at).toLocaleDateString()}
                </div>
                <div>
                  <strong>Identity Provider:</strong> Clerk Authentication
                </div>
              </div>

              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <CheckCircle2 size={13} color="#10b981" />
                <span>Patient profile and authentication credentials are authoritatively synchronized from Clerk.</span>
              </div>
            </div>

            {/* AI Screening Records */}
            <h5 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FileText size={16} color="#0284c7" />
              AI Oral Screening History ({patientDetail?.screenings?.length || 0})
            </h5>

            {patientDetail?.screenings?.length > 0 ? (
              <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '20px' }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Screening Date</th>
                      <th>Primary Finding</th>
                      <th>Confidence</th>
                      <th>Guidance Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientDetail.screenings.map((s) => {
                      const res = s.screening_results;
                      const pred = res?.primary_prediction || 'Analysis Complete';
                      const badgeClass =
                        pred === 'Normal'
                          ? 'badge-verified'
                          : pred === 'OPMD'
                          ? 'badge-pending'
                          : pred === 'Oral_Cancer'
                          ? 'badge-banned'
                          : 'badge-active';
                      return (
                        <tr key={s.id}>
                          <td>{new Date(s.created_at).toLocaleString()}</td>
                          <td>
                            <span className={`badge ${badgeClass}`}>{pred}</span>
                          </td>
                          <td>
                            {res?.primary_score ? `${(res.primary_score * 100).toFixed(1)}%` : '—'}
                          </td>
                          <td>{res?.screening_status || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '20px' }}>
                No completed AI screenings recorded for this patient.
              </p>
            )}

            {/* Doctor Review Requests */}
            <h5 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Clock size={16} color="#0284c7" />
              Doctor Review Requests ({patientDetail?.review_requests?.length || 0})
            </h5>

            {patientDetail?.review_requests?.length > 0 ? (
              <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Date Requested</th>
                      <th>Review Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientDetail.review_requests.map((r) => (
                      <tr key={r.id}>
                        <td>{new Date(r.created_at).toLocaleDateString()}</td>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                          {r.status.replace('_', ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: '#64748b' }}>No clinical review requests submitted.</p>
            )}
          </div>
        )}
      </Modal>

      {/* Ban Patient Modal */}
      <Modal
        isOpen={banModalOpen}
        onClose={() => setBanModalOpen(false)}
        title="Ban Patient Account"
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
        <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
          Banning patient <strong>{selectedPatient?.display_name || selectedPatient?.clerk_user_id}</strong> will
          immediately restrict their ability to save new AI screenings and request doctor reviews.
        </p>

        <div className="form-group">
          <label className="form-label">Reason for Account Ban *</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Inappropriate images uploaded / Terms of service violation"
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
            required
          />
        </div>
      </Modal>

      {/* Delete Patient Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Remove Patient Account"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={handleDeleteSubmit}
              disabled={actionLoading}
            >
              {actionLoading ? 'Deleting...' : 'Permanently Remove'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <AlertCircle size={28} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '6px' }}>Permanently remove this patient?</h4>
            <p style={{ fontSize: '13px', color: '#64748b' }}>
              Are you sure you want to remove <strong>{selectedPatient?.display_name || selectedPatient?.clerk_user_id}</strong>?
              This will permanently delete the patient profile and all associated oral screening records, review requests, and private messages.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
