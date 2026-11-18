import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  TrendingUp,
  Percent,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Building,
  Smartphone,
  Send,
  X,
  FileCheck,
  ChevronRight,
  UserCheck
} from 'lucide-react';
import { api } from '../api';
import StatCard from '../components/StatCard';
import Modal from '../components/Modal';

export default function FinancialPage() {
  const [activeTab, setActiveTab] = useState('due_balances'); // 'due_balances' | 'withdrawals' | 'ledger'
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [doctorsDue, setDoctorsDue] = useState({ doctors: [], total_platform_due_to_doctors: 0, total_platform_paid_out: 0 });
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState('all');
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [resolveForm, setResolveForm] = useState({
    transaction_reference: '',
    admin_notes: '',
  });
  const [actionLoading, setActionLoading] = useState(false);

  // New withdrawal modal
  const [newWithdrawalModalOpen, setNewWithdrawalModalOpen] = useState(false);
  const [newWithdrawalForm, setNewWithdrawalForm] = useState({
    doctor_id: '',
    doctor_name: '',
    amount: '',
    payment_method: 'bkash',
    phone_number: '',
    bank_name: '',
    branch_name: '',
    account_number: '',
    account_name: '',
    notes: '',
  });

  const loadFinancialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, txData, dueData, wdData] = await Promise.all([
        api.getFinancialStats(),
        api.getFinancialTransactions({ type: typeFilter, search: searchQuery }),
        api.getDoctorsDue(),
        api.getWithdrawals({ status: withdrawalStatusFilter }),
      ]);
      setStats(statsData);
      setTransactions(txData.items || []);
      setDoctorsDue(dueData || { doctors: [] });
      setWithdrawals(wdData.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load financial records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinancialData();
  }, [typeFilter, withdrawalStatusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadFinancialData();
  };

  const openResolveModal = (withdrawal) => {
    setSelectedWithdrawal(withdrawal);
    setResolveForm({
      transaction_reference: `TRX_${Date.now()}`,
      admin_notes: `Disbursed via ${withdrawal.payment_method.toUpperCase()}`,
    });
    setResolveModalOpen(true);
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!selectedWithdrawal) return;
    setActionLoading(true);
    try {
      await api.resolveWithdrawal(selectedWithdrawal.id, {
        transaction_reference: resolveForm.transaction_reference,
        admin_notes: resolveForm.admin_notes,
      });
      setResolveModalOpen(false);
      await loadFinancialData();
    } catch (err) {
      alert('Error resolving withdrawal: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectWithdrawal = async (withdrawal) => {
    const reason = prompt('Please enter the reason for rejecting this withdrawal:');
    if (!reason) return;
    try {
      await api.rejectWithdrawal(withdrawal.id, { rejection_reason: reason });
      await loadFinancialData();
    } catch (err) {
      alert('Error rejecting withdrawal: ' + err.message);
    }
  };

  const handleCreateWithdrawalSubmit = async (e) => {
    e.preventDefault();
    if (!newWithdrawalForm.doctor_id || !newWithdrawalForm.amount) {
      alert('Doctor and amount are required');
      return;
    }

    setActionLoading(true);
    try {
      const accountDetails = newWithdrawalForm.payment_method === 'bank'
        ? {
            bank_name: newWithdrawalForm.bank_name,
            branch_name: newWithdrawalForm.branch_name,
            account_number: newWithdrawalForm.account_number,
            account_name: newWithdrawalForm.account_name,
          }
        : {
            phone_number: newWithdrawalForm.phone_number,
          };

      await api.requestDoctorWithdrawal(newWithdrawalForm.doctor_id, {
        doctor_name: newWithdrawalForm.doctor_name,
        amount: parseFloat(newWithdrawalForm.amount),
        payment_method: newWithdrawalForm.payment_method,
        account_details: accountDetails,
        notes: newWithdrawalForm.notes,
      });

      setNewWithdrawalModalOpen(false);
      await loadFinancialData();
    } catch (err) {
      alert('Error creating withdrawal: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const getMethodBadge = (method) => {
    switch (method?.toLowerCase()) {
      case 'bkash':
        return <span className="badge" style={{ background: '#fdf2f8', color: '#db2777', border: '1px solid #fbcfe8' }}>bKash</span>;
      case 'nagad':
        return <span className="badge" style={{ background: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa' }}>Nagad</span>;
      case 'rocket':
        return <span className="badge" style={{ background: '#faf5ff', color: '#9333ea', border: '1px solid #e9d5ff' }}>Rocket</span>;
      case 'bank':
        return <span className="badge" style={{ background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0' }}>Bank Transfer</span>;
      default:
        return <span className="badge">{method}</span>;
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            Financial Ledger & Doctor Payouts
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b' }}>
            Doctor consultation fee split (80% Doctor / 20% Platform) & 100% Platform lab revenues. Manage doctor withdrawals via bKash, Nagad, Rocket, and Bank transfer.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              if (doctorsDue.doctors.length > 0) {
                const first = doctorsDue.doctors[0];
                setNewWithdrawalForm(prev => ({
                  ...prev,
                  doctor_id: first.doctor_id,
                  doctor_name: first.doctor_name,
                  amount: String(first.due_amount > 0 ? first.due_amount : 500),
                }));
              }
              setNewWithdrawalModalOpen(true);
            }}
          >
            + Request Doctor Withdrawal
          </button>
          <button className="btn btn-secondary btn-sm" onClick={loadFinancialData}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="stats-grid" style={{ marginBottom: '28px' }}>
        <StatCard
          label="Total Gross Volume"
          value={`৳${(stats?.total_gross_revenue || 0).toLocaleString()} BDT`}
          icon={TrendingUp}
          color="#0284c7"
          bg="#e0f2fe"
        />
        <StatCard
          label="Platform Net Revenue (20% Consult + Lab)"
          value={`৳${(stats?.total_platform_earnings || 0).toLocaleString()} BDT`}
          icon={ShieldCheck}
          color="#10b981"
          bg="#d1fae5"
        />
        <StatCard
          label="Total Doctor Earnings (80%)"
          value={`৳${(stats?.total_doctor_earned || stats?.total_doctor_payouts || 0).toLocaleString()} BDT`}
          icon={CreditCard}
          color="#0f172a"
          bg="#f1f5f9"
        />
        <StatCard
          label="Current Due to Doctors (To Pay)"
          value={`৳${(doctorsDue?.total_platform_due_to_doctors || 0).toLocaleString()} BDT`}
          icon={AlertCircle}
          color="#d97706"
          bg="#fef3c7"
        />
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <button
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeTab === 'due_balances' ? '2px solid #0284c7' : '2px solid transparent',
            background: 'none',
            fontWeight: 600,
            fontSize: '13px',
            color: activeTab === 'due_balances' ? '#0284c7' : '#64748b',
            cursor: 'pointer',
          }}
          onClick={() => setActiveTab('due_balances')}
        >
          Doctor Due Balances ({doctorsDue.doctors.length})
        </button>
        <button
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeTab === 'withdrawals' ? '2px solid #0284c7' : '2px solid transparent',
            background: 'none',
            fontWeight: 600,
            fontSize: '13px',
            color: activeTab === 'withdrawals' ? '#0284c7' : '#64748b',
            cursor: 'pointer',
          }}
          onClick={() => setActiveTab('withdrawals')}
        >
          Withdrawal Requests ({withdrawals.length})
        </button>
        <button
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeTab === 'ledger' ? '2px solid #0284c7' : '2px solid transparent',
            background: 'none',
            fontWeight: 600,
            fontSize: '13px',
            color: activeTab === 'ledger' ? '#0284c7' : '#64748b',
            cursor: 'pointer',
          }}
          onClick={() => setActiveTab('ledger')}
        >
          SSLCommerz Financial Ledger ({transactions.length})
        </button>
      </div>

      {/* TAB 1: Doctor Due Balances */}
      {activeTab === 'due_balances' && (
        <div className="card-table">
          <div className="table-header-bar">
            <div>
              <h2 className="table-title">Doctor Consultation Earnings & Due Amounts</h2>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Shows 80% earned by each doctor, total paid out, and current pending due amount platform owes to them.
              </p>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Consultations</th>
                <th>Total Earned (80%)</th>
                <th>Total Paid Out</th>
                <th>Pending Request</th>
                <th>Due Amount to Pay</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {doctorsDue.doctors.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                    No doctor consultations recorded yet.
                  </td>
                </tr>
              ) : (
                doctorsDue.doctors.map((doc) => (
                  <tr key={doc.doctor_id}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{doc.doctor_name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                        {doc.doctor_id}
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{doc.consultation_count}</span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>
                        ৳{doc.total_earned.toFixed(2)} BDT
                      </span>
                    </td>
                    <td>
                      <span style={{ color: '#16a34a', fontWeight: 600 }}>
                        ৳{doc.total_withdrawn.toFixed(2)} BDT
                      </span>
                    </td>
                    <td>
                      <span style={{ color: doc.pending_withdrawn > 0 ? '#d97706' : '#94a3b8' }}>
                        ৳{doc.pending_withdrawn.toFixed(2)} BDT
                      </span>
                    </td>
                    <td>
                      <span
                        className="badge"
                        style={{
                          background: doc.due_amount > 0 ? '#fef3c7' : '#f1f5f9',
                          color: doc.due_amount > 0 ? '#b45309' : '#64748b',
                          fontWeight: 700,
                          fontSize: '13px',
                        }}
                      >
                        ৳{doc.due_amount.toFixed(2)} BDT
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        disabled={doc.due_amount <= 0}
                        onClick={() => {
                          setNewWithdrawalForm(prev => ({
                            ...prev,
                            doctor_id: doc.doctor_id,
                            doctor_name: doc.doctor_name,
                            amount: String(doc.available_balance > 0 ? doc.available_balance : doc.due_amount),
                          }));
                          setNewWithdrawalModalOpen(true);
                        }}
                      >
                        Initiate Payout
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: Withdrawal Requests */}
      {activeTab === 'withdrawals' && (
        <div className="card-table">
          <div className="table-header-bar">
            <div>
              <h2 className="table-title">Doctor Withdrawal Requests ({withdrawals.length})</h2>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Doctors request payouts via bKash, Nagad, Rocket, or Bank Transfer. Admin verifies and marks payment resolved.
              </p>
            </div>

            <div className="table-actions">
              <select
                className="filter-select"
                value={withdrawalStatusFilter}
                onChange={(e) => setWithdrawalStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending Admin Resolution</option>
                <option value="resolved">Resolved / Paid</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Request ID & Date</th>
                <th>Doctor</th>
                <th>Requested Amount</th>
                <th>Payment Method</th>
                <th>Account Details</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No withdrawal requests found.
                  </td>
                </tr>
              ) : (
                withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '11px' }}>
                        #{w.id}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {new Date(w.requested_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{w.doctor_name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{w.doctor_id}</div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                        ৳{w.amount?.toFixed(2)}
                      </span>
                      <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '4px' }}>BDT</span>
                    </td>
                    <td>{getMethodBadge(w.payment_method)}</td>
                    <td>
                      {w.payment_method === 'bank' ? (
                        <div style={{ fontSize: '11px', lineHeight: 1.4 }}>
                          <div><strong>Bank:</strong> {w.account_details?.bank_name}</div>
                          <div><strong>A/C:</strong> {w.account_details?.account_number} ({w.account_details?.account_name})</div>
                          <div><strong>Branch:</strong> {w.account_details?.branch_name}</div>
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px' }}>
                          <Smartphone size={12} style={{ display: 'inline', marginRight: 4 }} />
                          <strong>{w.account_details?.phone_number || 'N/A'}</strong>
                        </div>
                      )}
                    </td>
                    <td>
                      {w.status === 'resolved' && (
                        <div>
                          <span className="badge badge-verified" style={{ background: '#d1fae5', color: '#047857' }}>
                            <CheckCircle2 size={11} /> Resolved
                          </span>
                          {w.transaction_reference && (
                            <div style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace', marginTop: 2 }}>
                              Ref: {w.transaction_reference}
                            </div>
                          )}
                        </div>
                      )}
                      {w.status === 'pending' && (
                        <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>
                          <Clock size={11} /> Pending Payout
                        </span>
                      )}
                      {w.status === 'rejected' && (
                        <div>
                          <span className="badge badge-danger" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                            Rejected
                          </span>
                          {w.rejection_reason && (
                            <div style={{ fontSize: '10px', color: '#b91c1c', marginTop: 2 }}>
                              {w.rejection_reason}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {w.status === 'pending' && (
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ background: '#10b981', borderColor: '#10b981' }}
                            onClick={() => openResolveModal(w)}
                          >
                            Resolve Payment
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: '#ef4444' }}
                            onClick={() => handleRejectWithdrawal(w)}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {w.status === 'resolved' && (
                        <span style={{ fontSize: '11px', color: '#16a34a' }}>
                          ✓ Disbursed
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: SSLCommerz Financial Ledger */}
      {activeTab === 'ledger' && (
        <div className="card-table">
          <div className="table-header-bar">
            <div>
              <h2 className="table-title">Transaction Records ({transactions.length})</h2>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Every payment verified via SSLCommerz Sandbox. Doctor Consultations split 80% Doctor / 20% Platform; Lab fees earned 100% by platform.
              </p>
            </div>

            <div className="table-actions">
              <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Search transaction ID, patient, doctor..."
                  className="search-input"
                  style={{ width: '280px' }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="btn btn-secondary btn-sm">
                  <Search size={14} />
                </button>
              </form>

              <select
                className="filter-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="all">All Transactions</option>
                <option value="consultation_fee">Doctor Consultations (80/20)</option>
                <option value="lab_fee">Pathology Lab Orders (100% Platform)</option>
              </select>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Transaction ID & Date</th>
                <th>Type & Service</th>
                <th>Parties (Patient & Doctor)</th>
                <th>Total Fee</th>
                <th>Doctor Share</th>
                <th>Platform Share</th>
                <th style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id || tx.gateway_tran_id}>
                  <td>
                    <div style={{ fontWeight: 600, fontFamily: 'monospace', color: '#0f172a' }}>
                      {tx.gateway_tran_id}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {new Date(tx.paid_at || tx.created_at).toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>
                      {tx.transaction_type === 'consultation_fee' ? 'Doctor Consultation' : 'Pathology Lab Test'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.description}
                    </div>
                  </td>
                  <td>
                    <div><strong>Patient:</strong> {tx.patient_name || 'Oralyn Patient'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      <strong>Doctor:</strong> {tx.doctor_name || 'Dr. Assigned'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>
                      ৳{tx.total_amount?.toFixed(2)}
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '4px' }}>BDT</span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: tx.doctor_share > 0 ? '#059669' : '#94a3b8' }}>
                      ৳{tx.doctor_share?.toFixed(2)}
                    </span>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.transaction_type === 'consultation_fee' ? '80% fee' : '0% (Lab Earn = Platform)'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#0284c7' }}>
                      ৳{tx.platform_share?.toFixed(2)}
                    </span>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.transaction_type === 'consultation_fee' ? '20% platform' : '100% platform revenue'}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="badge badge-active" style={{ background: '#e0f2fe', color: '#0369a1' }}>
                      <CheckCircle2 size={11} /> {tx.payment_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* RESOLVE PAYMENT MODAL */}
      <Modal
        isOpen={resolveModalOpen}
        onClose={() => setResolveModalOpen(false)}
        title="Resolve Doctor Payout"
      >
        {selectedWithdrawal && (
          <form onSubmit={handleResolveSubmit}>
            <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Disbursing payout to:</div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{selectedWithdrawal.doctor_name}</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#16a34a', marginTop: '6px' }}>
                ৳{selectedWithdrawal.amount?.toFixed(2)} BDT
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                Method: <strong>{selectedWithdrawal.payment_method?.toUpperCase()}</strong>
                {selectedWithdrawal.payment_method === 'bank' ? (
                  ` - Bank: ${selectedWithdrawal.account_details?.bank_name}, A/C: ${selectedWithdrawal.account_details?.account_number}`
                ) : (
                  ` - Number: ${selectedWithdrawal.account_details?.phone_number}`
                )}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">Payment Transaction ID / Reference (bKash/Nagad/Bank Ref) *</label>
              <input
                type="text"
                className="form-control"
                required
                value={resolveForm.transaction_reference}
                onChange={(e) => setResolveForm({ ...resolveForm, transaction_reference: e.target.value })}
                placeholder="e.g. BKH98234710, TX_NAGAD_123, or Cheque No."
              />
            </div>

            <div className="form-group" style={{ marginBottom: '18px' }}>
              <label className="form-label">Admin Notes / Disbursal Remarks</label>
              <textarea
                className="form-control"
                rows={2}
                value={resolveForm.admin_notes}
                onChange={(e) => setResolveForm({ ...resolveForm, admin_notes: e.target.value })}
                placeholder="Optional disbursal details..."
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setResolveModalOpen(false)}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ background: '#10b981', borderColor: '#10b981' }}
                disabled={actionLoading}
              >
                {actionLoading ? 'Disbursing...' : 'Confirm & Mark Resolved'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* NEW WITHDRAWAL REQUEST MODAL */}
      <Modal
        isOpen={newWithdrawalModalOpen}
        onClose={() => setNewWithdrawalModalOpen(false)}
        title="Initiate Doctor Withdrawal Request"
      >
        <form onSubmit={handleCreateWithdrawalSubmit}>
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Select Doctor *</label>
            <select
              className="form-control"
              required
              value={newWithdrawalForm.doctor_id}
              onChange={(e) => {
                const doc = doctorsDue.doctors.find(d => d.doctor_id === e.target.value);
                setNewWithdrawalForm({
                  ...newWithdrawalForm,
                  doctor_id: e.target.value,
                  doctor_name: doc ? doc.doctor_name : '',
                  amount: doc && doc.due_amount > 0 ? String(doc.due_amount) : '500',
                });
              }}
            >
              <option value="">-- Choose Doctor --</option>
              {doctorsDue.doctors.map(d => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  {d.doctor_name} (Due: ৳{d.due_amount} BDT)
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Withdrawal Amount (BDT) *</label>
            <input
              type="number"
              step="any"
              className="form-control"
              required
              value={newWithdrawalForm.amount}
              onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, amount: e.target.value })}
              placeholder="e.g. 800"
            />
          </div>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Payout Method *</label>
            <select
              className="form-control"
              value={newWithdrawalForm.payment_method}
              onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, payment_method: e.target.value })}
            >
              <option value="bkash">bKash (Mobile Financial Services)</option>
              <option value="nagad">Nagad (Mobile Financial Services)</option>
              <option value="rocket">Rocket (DBBL MFS)</option>
              <option value="bank">Bank Transfer (EFT / NPSB)</option>
            </select>
          </div>

          {newWithdrawalForm.payment_method === 'bank' ? (
            <>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Bank Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Dutch Bangla Bank, Brac Bank"
                  value={newWithdrawalForm.bank_name}
                  onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, bank_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Branch Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Dhanmondi Branch"
                  value={newWithdrawalForm.branch_name}
                  onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, branch_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Account Number</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 152.120.98471"
                  value={newWithdrawalForm.account_number}
                  onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, account_number: e.target.value })}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Account Holder Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Dr. Siam Kabir"
                  value={newWithdrawalForm.account_name}
                  onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, account_name: e.target.value })}
                  required
                />
              </div>
            </>
          ) : (
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">{newWithdrawalForm.payment_method.toUpperCase()} Mobile Number *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 01712345678"
                value={newWithdrawalForm.phone_number}
                onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, phone_number: e.target.value })}
                required
              />
            </div>
          )}

          <div className="form-group" style={{ marginBottom: '18px' }}>
            <label className="form-label">Optional Notes</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Consultation earnings withdrawal"
              value={newWithdrawalForm.notes}
              onChange={(e) => setNewWithdrawalForm({ ...newWithdrawalForm, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setNewWithdrawalModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={actionLoading}
            >
              {actionLoading ? 'Submitting...' : 'Submit Withdrawal Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
