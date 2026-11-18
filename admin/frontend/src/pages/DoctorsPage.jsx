import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  UserX,
  Clock,
  AlertTriangle,
  Plus,
  Search,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  Trash2,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  Edit2,
  Stethoscope,
  Building,
} from 'lucide-react';
import { api } from '../api';
import Modal from '../components/Modal';

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDoctorDetail, setSelectedDoctorDetail] = useState(null);

  // Form states
  const [newDoctor, setNewDoctor] = useState({
    display_name: '',
    specialization: '',
    qualification: '',
    registration_reference: '',
    workplace: '',
    consultation_fee: 500,
    verification_state: 'verified',
  });

  const [editDoctorForm, setEditDoctorForm] = useState({
    display_name: '',
    specialization: '',
    qualification: '',
    registration_reference: '',
    workplace: '',
    consultation_fee: 500,
  });

  const [suspensionData, setSuspensionData] = useState({
    days: 7,
    reason: '',
  });

  const [actionLoading, setActionLoading] = useState(false);

  const loadDoctors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDoctors({
        status: statusFilter,
        search: searchQuery,
      });
      setDoctors(data.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadDoctors();
  };

  // Add doctor
  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.addDoctor(newDoctor);
      setAddModalOpen(false);
      setNewDoctor({
        display_name: '',
        specialization: '',
        qualification: '',
        registration_reference: '',
        workplace: '',
        consultation_fee: 500,
        verification_state: 'verified',
      });
      loadDoctors();
    } catch (err) {
      alert(`Failed to add doctor: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Edit Modal
  const openEdit = (doctor) => {
    setSelectedDoctor(doctor);
    setEditDoctorForm({
      display_name: doctor.display_name || '',
      specialization: doctor.specialization || '',
      qualification: doctor.qualification || '',
      registration_reference: doctor.registration_reference || '',
      workplace: doctor.workplace || '',
      consultation_fee: doctor.consultation_fee !== undefined ? doctor.consultation_fee : 500,
    });
    setEditModalOpen(true);
  };

  // Submit Edit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    setActionLoading(true);
    try {
      await api.updateDoctor(selectedDoctor.clerk_user_id, editDoctorForm);
      setEditModalOpen(false);
      loadDoctors();
    } catch (err) {
      alert(`Failed to update doctor: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Suspend doctor
  const openSuspendModal = (doctor) => {
    setSelectedDoctor(doctor);
    setSuspensionData({ days: 7, reason: '' });
    setSuspendModalOpen(true);
  };

  const handleSuspendSubmit = async () => {
    if (!selectedDoctor) return;
    setActionLoading(true);
    try {
      await api.suspendDoctor(selectedDoctor.clerk_user_id, suspensionData);
      setSuspendModalOpen(false);
      loadDoctors();
    } catch (err) {
      alert(`Failed to suspend doctor: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Reinstate doctor
  const handleReinstate = async (doctor) => {
    if (!confirm(`Reinstate ${doctor.display_name} to active verified status? They will become available to patients for reviews.`)) return;
    try {
      await api.reinstateDoctor(doctor.clerk_user_id);
      loadDoctors();
    } catch (err) {
      alert(`Failed to reinstate doctor: ${err.message}`);
    }
  };

  // Verify doctor (Mobile sign-up verification)
  const handleVerify = async (doctor) => {
    try {
      await api.verifyDoctor(doctor.clerk_user_id);
      loadDoctors();
    } catch (err) {
      alert(`Failed to verify doctor: ${err.message}`);
    }
  };

  // Reject doctor
  const handleReject = async (doctor) => {
    const reason = prompt(`Enter rejection reason for ${doctor.display_name}:`, 'Credentials incomplete or unverified');
    if (reason === null) return;
    try {
      await api.rejectDoctor(doctor.clerk_user_id, reason);
      loadDoctors();
    } catch (err) {
      alert(`Failed to reject doctor: ${err.message}`);
    }
  };

  // Delete doctor
  const openDeleteModal = (doctor) => {
    setSelectedDoctor(doctor);
    setDeleteModalOpen(true);
  };

  const handleDeleteDoctor = async () => {
    if (!selectedDoctor) return;
    setActionLoading(true);
    try {
      await api.deleteDoctor(selectedDoctor.clerk_user_id);
      setDeleteModalOpen(false);
      loadDoctors();
    } catch (err) {
      alert(`Failed to delete doctor: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // View detail
  const openDetail = async (doctor) => {
    setSelectedDoctor(doctor);
    setDetailModalOpen(true);
    try {
      const full = await api.getDoctor(doctor.clerk_user_id);
      setSelectedDoctorDetail(full);
    } catch (err) {
      console.error(err);
    }
  };

  const formatSuspension = (doc) => {
    if (doc.verification_state !== 'suspended') return null;
    if (doc.is_suspension_expired) {
      return (
        <span style={{ fontSize: '11px', color: '#f59e0b', fontWeight: 600 }}>
          Suspension Expired
        </span>
      );
    }
    if (doc.suspended_until) {
      const untilDate = new Date(doc.suspended_until).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      return (
        <span style={{ fontSize: '11px', color: '#ef4444', fontWeight: 600 }}>
          Hidden from patients until {untilDate}
        </span>
      );
    }
    return <span style={{ fontSize: '11px', color: '#ef4444' }}>Indefinite (Hidden)</span>;
  };

  const pendingDoctors = doctors.filter((d) => d.verification_state === 'pending');

  return (
    <div>
      {/* Mobile App Doctor Sign-ups Verification Banner */}
      {pendingDoctors.length > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #fef3c7, #fffbeb)',
          border: '1px solid #fde68a',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: '#f59e0b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}>
              <Stethoscope size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#92400e' }}>
                {pendingDoctors.length} New Doctor Sign-up{pendingDoctors.length > 1 ? 's' : ''} from Mobile App
              </h3>
              <p style={{ fontSize: '12px', color: '#b45309' }}>
                Doctors registered through the mobile app are awaiting license verification.
              </p>
            </div>
          </div>
          <button
            className="btn btn-warning btn-sm"
            onClick={() => setStatusFilter('pending')}
          >
            Review Pending ({pendingDoctors.length}) &rarr;
          </button>
        </div>
      )}

      <div className="card-table">
        <div className="table-header-bar">
          <div>
            <h2 className="table-title">Doctor Directory ({doctors.length})</h2>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              Manage doctor profiles, verify new registrations, and control consultation availability.
            </p>
          </div>

          <div className="table-actions">
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Search name, license, hospital..."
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
              <option value="all">All States</option>
              <option value="verified">Verified (Available to Patients)</option>
              <option value="pending">Pending Application</option>
              <option value="suspended">Suspended (Hidden from Patients)</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => setAddModalOpen(true)}
            >
              <Plus size={14} /> Add Doctor
            </button>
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
            <div>Loading doctor records...</div>
          </div>
        ) : doctors.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: '#64748b' }}>
            <UserX size={32} style={{ marginBottom: '8px', opacity: 0.5 }} />
            <div>No doctors match the selected criteria.</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Specialization & Qualification</th>
                <th>Workplace & Reg #</th>
                <th>Consultation Fee</th>
                <th>Status & Availability</th>
                <th>Active Cases</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {doctors.map((doc) => (
                <tr key={doc.clerk_user_id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{doc.display_name}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                      {doc.clerk_user_id}
                    </div>
                  </td>
                  <td>
                    <div>{doc.specialization}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{doc.qualification}</div>
                  </td>
                  <td>
                    <div>{doc.workplace || '—'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Ref: {doc.registration_reference}</div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>৳{doc.consultation_fee || 500}</span>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>80% Dr / 20% Plat</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                      {doc.verification_state === 'verified' && (
                        <span className="badge badge-verified">
                          <CheckCircle2 size={11} /> Available to Patients
                        </span>
                      )}
                      {doc.verification_state === 'pending' && (
                        <span className="badge badge-pending">
                          <Clock size={11} /> Pending Mobile Sign-Up
                        </span>
                      )}
                      {doc.verification_state === 'suspended' && (
                        <span className="badge badge-suspended">
                          <AlertTriangle size={11} /> Suspended (Hidden)
                        </span>
                      )}
                      {doc.verification_state === 'rejected' && (
                        <span className="badge badge-rejected">
                          Rejected
                        </span>
                      )}
                      {formatSuspension(doc)}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: doc.active_assignments_count > 0 ? '#0284c7' : '#64748b' }}>
                      {doc.active_assignments_count}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        title="View details & case history"
                        onClick={() => openDetail(doc)}
                      >
                        <Eye size={13} />
                      </button>

                      <button
                        className="btn btn-secondary btn-sm"
                        title="Edit Doctor Details"
                        onClick={() => openEdit(doc)}
                      >
                        <Edit2 size={13} />
                      </button>

                      {doc.verification_state === 'pending' && (
                        <>
                          <button
                            className="btn btn-success btn-sm"
                            title="Verify and Approve Sign-up"
                            onClick={() => handleVerify(doc)}
                          >
                            <CheckCircle2 size={13} /> Verify Sign-Up
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            title="Reject Sign-up"
                            onClick={() => handleReject(doc)}
                          >
                            <XCircle size={13} />
                          </button>
                        </>
                      )}

                      {doc.verification_state === 'verified' && (
                        <button
                          className="btn btn-warning btn-sm"
                          title="Suspend Access & Hide from Patients"
                          onClick={() => openSuspendModal(doc)}
                        >
                          <Clock size={13} /> Suspend
                        </button>
                      )}

                      {doc.verification_state === 'suspended' && (
                        <button
                          className="btn btn-success btn-sm"
                          title="Reinstate to Available Status"
                          onClick={() => handleReinstate(doc)}
                        >
                          <RotateCcw size={13} /> Reinstate
                        </button>
                      )}

                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#ef4444' }}
                        title="Delete Doctor from System"
                        onClick={() => openDeleteModal(doc)}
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

      {/* Add Doctor Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Doctor"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setAddModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleAddDoctor}
              disabled={actionLoading}
            >
              {actionLoading ? 'Saving...' : 'Add Doctor'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAddDoctor}>
          <div className="form-group">
            <label className="form-label">Full Name & Title *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Dr. Sarah Jenkins, BDS"
              value={newDoctor.display_name}
              onChange={(e) => setNewDoctor({ ...newDoctor, display_name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Specialization *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Oral & Maxillofacial Pathology"
              value={newDoctor.specialization}
              onChange={(e) => setNewDoctor({ ...newDoctor, specialization: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Degrees & Qualifications *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. BDS, FCPS (Oral Surgery)"
              value={newDoctor.qualification}
              onChange={(e) => setNewDoctor({ ...newDoctor, qualification: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Medical Registration / License Reference *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. BMDC-REG-49201"
              value={newDoctor.registration_reference}
              onChange={(e) => setNewDoctor({ ...newDoctor, registration_reference: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Hospital / Practice Workplace</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Dental University Hospital"
              value={newDoctor.workplace}
              onChange={(e) => setNewDoctor({ ...newDoctor, workplace: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Consultation Fee (BDT) *</label>
            <input
              type="number"
              min={100}
              step={50}
              className="form-control"
              placeholder="e.g. 800"
              value={newDoctor.consultation_fee}
              onChange={(e) => setNewDoctor({ ...newDoctor, consultation_fee: parseInt(e.target.value, 10) || 0 })}
              required
            />
            <small style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '4px' }}>
              Managed by Super Admin. Patient pays via SSLCommerz. Doctor receives 80%, Platform earns 20%.
            </small>
          </div>

          <div className="form-group">
            <label className="form-label">Initial Verification Status</label>
            <select
              className="form-control"
              value={newDoctor.verification_state}
              onChange={(e) => setNewDoctor({ ...newDoctor, verification_state: e.target.value })}
            >
              <option value="verified">Verified (Immediate Case Review Access)</option>
              <option value="pending">Pending Application</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Edit Doctor Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Doctor Credentials"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleEditSubmit}
              disabled={actionLoading}
            >
              {actionLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name & Title *</label>
            <input
              type="text"
              className="form-control"
              value={editDoctorForm.display_name}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, display_name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Specialization *</label>
            <input
              type="text"
              className="form-control"
              value={editDoctorForm.specialization}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, specialization: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Degrees & Qualifications *</label>
            <input
              type="text"
              className="form-control"
              value={editDoctorForm.qualification}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, qualification: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Medical Registration / License Reference *</label>
            <input
              type="text"
              className="form-control"
              value={editDoctorForm.registration_reference}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, registration_reference: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Hospital / Practice Workplace</label>
            <input
              type="text"
              className="form-control"
              value={editDoctorForm.workplace}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, workplace: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Consultation Fee (BDT) *</label>
            <input
              type="number"
              min={100}
              step={50}
              className="form-control"
              value={editDoctorForm.consultation_fee}
              onChange={(e) => setEditDoctorForm({ ...editDoctorForm, consultation_fee: parseInt(e.target.value, 10) || 0 })}
              required
            />
            <small style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '4px' }}>
              Super Admin fee control. Doctor receives 80% (৳{Math.round((editDoctorForm.consultation_fee || 500) * 0.8)}), Platform earns 20% (৳{Math.round((editDoctorForm.consultation_fee || 500) * 0.2)}).
            </small>
          </div>
        </form>
      </Modal>

      {/* Suspend Doctor Modal */}
      <Modal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title={`Suspend Doctor: ${selectedDoctor?.display_name}`}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setSuspendModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={handleSuspendSubmit}
              disabled={actionLoading}
            >
              {actionLoading ? 'Suspending...' : 'Confirm Suspension'}
            </button>
          </>
        }
      >
        <div style={{ marginBottom: '16px' }}>
          <p style={{ fontSize: '13px', color: '#64748b' }}>
            Suspending this doctor immediately hides them from the patient directory and prevents patients from forwarding cases to them.
            Any active review assignments are automatically revoked.
          </p>
        </div>

        <div className="form-group">
          <label className="form-label">Suspension Duration</label>
          <div className="radio-pill-group">
            {[1, 3, 7, 30].map((d) => (
              <div
                key={d}
                className={`radio-pill ${suspensionData.days === d ? 'selected' : ''}`}
                onClick={() => setSuspensionData({ ...suspensionData, days: d })}
              >
                {d} {d === 1 ? 'Day' : 'Days'}
              </div>
            ))}
          </div>
          <div style={{ marginTop: '8px' }}>
            <div
              className={`radio-pill ${suspensionData.days === null ? 'selected' : ''}`}
              onClick={() => setSuspensionData({ ...suspensionData, days: null })}
            >
              Indefinite (Hidden until manually reinstated)
            </div>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Reason / Notes for Audit Record</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Conduct review / License verification pending"
            value={suspensionData.reason}
            onChange={(e) => setSuspensionData({ ...suspensionData, reason: e.target.value })}
          />
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedDoctorDetail(null);
        }}
        title="Doctor Profile & History"
        footer={
          <button className="btn btn-secondary" onClick={() => setDetailModalOpen(false)}>
            Close
          </button>
        }
      >
        {selectedDoctor && (
          <div>
            <div style={{ marginBottom: '16px' }}>
              <h4 style={{ fontSize: '16px', fontWeight: 700 }}>{selectedDoctor.display_name}</h4>
              <p style={{ fontSize: '12px', color: '#64748b' }}>{selectedDoctor.clerk_user_id}</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '13px', marginBottom: '20px' }}>
              <div><strong>Specialization:</strong> {selectedDoctor.specialization}</div>
              <div><strong>Degree:</strong> {selectedDoctor.qualification}</div>
              <div><strong>License Ref:</strong> {selectedDoctor.registration_reference}</div>
              <div><strong>Hospital:</strong> {selectedDoctor.workplace || 'Not listed'}</div>
              <div><strong>Verification:</strong> {selectedDoctor.verification_state}</div>
              <div>
                <strong>Suspension:</strong>{' '}
                {selectedDoctor.suspended_until
                  ? new Date(selectedDoctor.suspended_until).toLocaleString()
                  : 'None (Available)'}
              </div>
            </div>

            {selectedDoctor.suspension_reason && (
              <div style={{ padding: '10px 14px', background: '#fee2e2', borderRadius: '8px', fontSize: '12px', color: '#991b1b', marginBottom: '16px' }}>
                <strong>Suspension Note:</strong> {selectedDoctor.suspension_reason}
              </div>
            )}

            <h5 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>Recent Case Assignments</h5>
            {selectedDoctorDetail?.cases?.length > 0 ? (
              <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table" style={{ fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th>Case ID</th>
                      <th>Assigned</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDoctorDetail.cases.map((c) => (
                      <tr key={c.id}>
                        <td style={{ fontFamily: 'monospace' }}>{c.id.substring(0, 8)}...</td>
                        <td>{new Date(c.assigned_at).toLocaleDateString()}</td>
                        <td>
                          {c.revoked_at ? (
                            <span style={{ color: '#ef4444' }}>Revoked</span>
                          ) : (
                            <span style={{ color: '#10b981' }}>Active</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: '#64748b' }}>No case assignments found for this doctor.</p>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Remove Doctor"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-danger"
              onClick={handleDeleteDoctor}
              disabled={actionLoading}
            >
              {actionLoading ? 'Removing...' : 'Confirm Remove'}
            </button>
          </>
        }
      >
        <p style={{ fontSize: '13px', color: '#64748b' }}>
          Are you sure you want to remove <strong>{selectedDoctor?.display_name}</strong> from the clinical roster?
          Their active assignments and reviews will be safely cleaned up and they will be removed from the practitioner directory.
        </p>
      </Modal>
    </div>
  );
}
