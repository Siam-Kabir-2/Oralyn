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
  X,
  Edit2,
  Check,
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

  // Direct Pay Doctor Modal
  const [directPayoutModalOpen, setDirectPayoutModalOpen] = useState(false);
  const [selectedPayoutDoctor, setSelectedPayoutDoctor] = useState(null);
  const [directPayoutForm, setDirectPayoutForm] = useState({
    amount: '',
    payment_method: 'bkash',
    phone_number: '',
    bank_name: '',
    branch_name: '',
    account_number: '',
    account_name: '',
    transaction_reference: '',
    admin_notes: '',
  });

  // Edit Preferred Payout Method Modal
  const [editMethodModalOpen, setEditMethodModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [editMethodForm, setEditMethodForm] = useState({
    method: 'bkash',
    phone_number: '',
    bank_name: '',
    branch_name: '',
    account_number: '',
    account_name: '',
  });

  // Mark Request as Paid Modal
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [resolveForm, setResolveForm] = useState({
    transaction_reference: '',
    admin_notes: '',
  });
  const [actionLoading, setActionLoading] = useState(false);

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

  // Open Direct Pay Doctor Modal
  const openDirectPayoutModal = (doc) => {
    setSelectedPayoutDoctor(doc);
    const pref = doc.preferred_payment_method || {};
    const method = pref.method || 'bkash';

    setDirectPayoutForm({
      amount: String(doc.due_amount > 0 ? doc.due_amount : 0),
      payment_method: method,
      phone_number: pref.phone_number || '01712345678',
      bank_name: pref.bank_name || 'Dutch Bangla Bank Ltd',
      branch_name: pref.branch_name || 'Principal Branch',
      account_number: pref.account_number || '',
      account_name: pref.account_name || doc.doctor_name,
      transaction_reference: `TRX_${Date.now()}`,
      admin_notes: `Direct payout via ${method.toUpperCase()} for consultations`,
    });
    setDirectPayoutModalOpen(true);
  };

  // Submit Direct Pay Doctor
  const handleDirectPayoutSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPayoutDoctor) return;
    const amountNum = parseFloat(directPayoutForm.amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('Please enter a valid payout amount');
      return;
    }
    if (!directPayoutForm.transaction_reference.trim()) {
      alert('Transaction ID / Reference is required');
      return;
    }

    setActionLoading(true);
    try {
      const accountDetails = directPayoutForm.payment_method === 'bank'
        ? {
            bank_name: directPayoutForm.bank_name,
            branch_name: directPayoutForm.branch_name,
            account_number: directPayoutForm.account_number,
            account_name: directPayoutForm.account_name,
          }
        : {
            phone_number: directPayoutForm.phone_number,
          };

      await api.directPayout({
        doctor_id: selectedPayoutDoctor.doctor_id,
        doctor_name: selectedPayoutDoctor.doctor_name,
        amount: amountNum,
        payment_method: directPayoutForm.payment_method,
        account_details: accountDetails,
        transaction_reference: directPayoutForm.transaction_reference.trim(),
        admin_notes: directPayoutForm.admin_notes.trim(),
      });

      setDirectPayoutModalOpen(false);
      await loadFinancialData();
    } catch (err) {
      alert('Error disbursing payout: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Edit Preferred Method Modal
  const openEditMethodModal = (doc) => {
    setEditingDoctor(doc);
    const pref = doc.preferred_payment_method || {};
    setEditMethodForm({
      method: pref.method || 'bkash',
      phone_number: pref.phone_number || '',
      bank_name: pref.bank_name || '',
      branch_name: pref.branch_name || '',
      account_number: pref.account_number || '',
      account_name: pref.account_name || doc.doctor_name,
    });
    setEditMethodModalOpen(true);
  };

  // Save Preferred Method
  const handleSavePreferredMethod = async (e) => {
    e.preventDefault();
    if (!editingDoctor) return;
    setActionLoading(true);
    try {
      const payload = editMethodForm.method === 'bank'
        ? {
            method: 'bank',
            bank_name: editMethodForm.bank_name,
            branch_name: editMethodForm.branch_name,
            account_number: editMethodForm.account_number,
            account_name: editMethodForm.account_name,
          }
        : {
            method: editMethodForm.method,
            phone_number: editMethodForm.phone_number,
          };

      await api.updateDoctorPreferredPayoutMethod(editingDoctor.doctor_id, payload);
      setEditMethodModalOpen(false);
      await loadFinancialData();
    } catch (err) {
      alert('Error updating payment method: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Mark As Paid Modal for incoming requests
  const openResolveModal = (withdrawal) => {
    setSelectedWithdrawal(withdrawal);
    setResolveForm({
      transaction_reference: `TRX_${Date.now()}`,
      admin_notes: `Disbursed via ${withdrawal.payment_method.toUpperCase()}`,
    });
    setResolveModalOpen(true);
  };

  // Confirm Mark As Paid
  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!selectedWithdrawal) return;
    setActionLoading(true);
    try {
      await api.resolveWithdrawal(selectedWithdrawal.id, {
        transaction_reference: resolveForm.transaction_reference.trim(),
        admin_notes: resolveForm.admin_notes.trim(),
      });
      setResolveModalOpen(false);
      await loadFinancialData();
    } catch (err) {
      alert('Error marking as paid: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Reject Withdrawal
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
            Doctor consultation fee split (80% Doctor / 20% Platform) & 100% Platform lab revenues. View doctor due amounts, check their preferred payment methods, and directly disburse payouts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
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
          Withdrawal & Payout Requests ({withdrawals.length})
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
                Shows 80% earned by each doctor, their preferred payment method, and current pending due amount platform owes to them. Click "Pay Doctor" to directly disburse funds.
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
                <th>Preferred Payment Method</th>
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
                doctorsDue.doctors.map((doc) => {
                  const pref = doc.preferred_payment_method || {};
                  return (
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
                      {/* PREFERRED PAYMENT METHOD COLUMN */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div>
                            <div>{getMethodBadge(pref.method || 'bkash')}</div>
                            <div style={{ fontSize: '11px', color: '#334155', fontWeight: 500, marginTop: '3px' }}>
                              {pref.method === 'bank' ? (
                                <span>{pref.bank_name || 'Bank'} A/C {pref.account_number || 'N/A'}</span>
                              ) : (
                                <span>{pref.phone_number || '01712345678'}</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ padding: '2px 6px', fontSize: '10px' }}
                            title="Edit preferred payout method"
                            onClick={() => openEditMethodModal(doc)}
                          >
                            <Edit2 size={10} />
                          </button>
                        </div>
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
                        {doc.due_amount > 0 ? (
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ background: '#10b981', borderColor: '#10b981' }}
                            onClick={() => openDirectPayoutModal(doc)}
                          >
                            <CreditCard size={12} /> Pay Doctor (৳{doc.due_amount.toFixed(2)})
                          </button>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: 600 }}>
                            ✓ All Settled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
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
              <h2 className="table-title">Doctor Payout & Withdrawal Requests ({withdrawals.length})</h2>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                All payout records and doctor requests via bKash, Nagad, Rocket, or Bank Transfer. Review requests, disburse funds, and mark as Paid.
              </p>
            </div>

            <div className="table-actions">
              <select
                className="filter-select"
                value={withdrawalStatusFilter}
                onChange={(e) => setWithdrawalStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending Admin Action</option>
                <option value="paid">Paid / Disbursed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Record ID & Date</th>
                <th>Doctor</th>
                <th>Amount</th>
                <th>Payment Method</th>
                <th>Destination Account</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No payout or withdrawal records found.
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
                      {(w.status === 'paid' || w.status === 'resolved') && (
                        <div>
                          <span className="badge badge-verified" style={{ background: '#d1fae5', color: '#047857' }}>
                            <CheckCircle2 size={11} /> Paid
                          </span>
                          {w.transaction_reference && (
                            <div style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace', marginTop: 2 }}>
                              TrxID: {w.transaction_reference}
                            </div>
                          )}
                        </div>
                      )}
                      {w.status === 'pending' && (
                        <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>
                          <Clock size={11} /> Pending Action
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
                            <CheckCircle2 size={12} /> Mark as Paid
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
                      {(w.status === 'paid' || w.status === 'resolved') && (
                        <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600 }}>
                          ✓ Disbursed & Settled
                        </span>
                      )}
                      {w.status === 'rejected' && (
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                          Rejected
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
              <h2 className="table-title">SSLCommerz Financial Ledger ({transactions.length})</h2>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                Auditable log of all consultation fee transactions (80/20 split) and pathology lab orders (100% platform revenue).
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

      {/* DIRECT PAY DOCTOR MODAL */}
      <Modal
        isOpen={directPayoutModalOpen}
        onClose={() => setDirectPayoutModalOpen(false)}
        title={selectedPayoutDoctor ? `Pay Doctor Due: ${selectedPayoutDoctor.doctor_name}` : 'Disburse Payout'}
      >
        {selectedPayoutDoctor && (
          <form onSubmit={handleDirectPayoutSubmit}>
            <div style={{ padding: '14px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Doctor Due Balance:</div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{selectedPayoutDoctor.doctor_name}</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
                ৳{selectedPayoutDoctor.due_amount?.toFixed(2)} BDT
              </div>
              <div style={{ fontSize: '12px', color: '#334155', marginTop: '6px' }}>
                Preferred Payout Method: <strong>{directPayoutForm.payment_method?.toUpperCase()}</strong>
                {directPayoutForm.payment_method === 'bank' ? (
                  ` - Bank: ${directPayoutForm.bank_name}, A/C: ${directPayoutForm.account_number}`
                ) : (
                  ` - Mobile: ${directPayoutForm.phone_number}`
                )}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label className="form-label">Payout Amount (BDT) *</label>
              <input
                type="number"
                step="any"
                className="form-control"
                required
                value={directPayoutForm.amount}
                max={selectedPayoutDoctor.due_amount}
                onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, amount: e.target.value })}
                placeholder={`Max: ৳${selectedPayoutDoctor.due_amount}`}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label className="form-label">Payout Method *</label>
              <select
                className="form-control"
                value={directPayoutForm.payment_method}
                onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, payment_method: e.target.value })}
              >
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="bank">Bank Transfer</option>
              </select>
            </div>

            {directPayoutForm.payment_method === 'bank' ? (
              <>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Bank Name</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={directPayoutForm.bank_name}
                    onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, bank_name: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Account Number</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={directPayoutForm.account_number}
                    onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, account_number: e.target.value })}
                  />
                </div>
              </>
            ) : (
              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">{directPayoutForm.payment_method.toUpperCase()} Mobile Number *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={directPayoutForm.phone_number}
                  onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, phone_number: e.target.value })}
                />
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label className="form-label">Payment Transaction ID / Reference (TrxID) *</label>
              <input
                type="text"
                className="form-control"
                required
                value={directPayoutForm.transaction_reference}
                onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, transaction_reference: e.target.value })}
                placeholder="e.g. BKH98234710, TX_NAGAD_123, or EFT Ref"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '18px' }}>
              <label className="form-label">Disbursal Remarks</label>
              <input
                type="text"
                className="form-control"
                value={directPayoutForm.admin_notes}
                onChange={(e) => setDirectPayoutForm({ ...directPayoutForm, admin_notes: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDirectPayoutModalOpen(false)}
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
                {actionLoading ? 'Processing...' : 'Confirm & Mark as Paid'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* EDIT PREFERRED METHOD MODAL */}
      <Modal
        isOpen={editMethodModalOpen}
        onClose={() => setEditMethodModalOpen(false)}
        title={editingDoctor ? `Preferred Payout Method: ${editingDoctor.doctor_name}` : 'Edit Payment Method'}
      >
        <form onSubmit={handleSavePreferredMethod}>
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Select Payout Method *</label>
            <select
              className="form-control"
              value={editMethodForm.method}
              onChange={(e) => setEditMethodForm({ ...editMethodForm, method: e.target.value })}
            >
              <option value="bkash">bKash (Mobile Banking)</option>
              <option value="nagad">Nagad (Mobile Banking)</option>
              <option value="rocket">Rocket (DBBL MFS)</option>
              <option value="bank">Bank Transfer</option>
            </select>
          </div>

          {editMethodForm.method === 'bank' ? (
            <>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Bank Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Dutch Bangla Bank Ltd"
                  value={editMethodForm.bank_name}
                  onChange={(e) => setEditMethodForm({ ...editMethodForm, bank_name: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Branch Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Dhanmondi"
                  value={editMethodForm.branch_name}
                  onChange={(e) => setEditMethodForm({ ...editMethodForm, branch_name: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Account Number</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. 152.120.98471"
                  value={editMethodForm.account_number}
                  onChange={(e) => setEditMethodForm({ ...editMethodForm, account_number: e.target.value })}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '10px' }}>
                <label className="form-label">Account Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={editMethodForm.account_name}
                  onChange={(e) => setEditMethodForm({ ...editMethodForm, account_name: e.target.value })}
                />
              </div>
            </>
          ) : (
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">{editMethodForm.method.toUpperCase()} Mobile Number *</label>
              <input
                type="text"
                className="form-control"
                required
                placeholder="01XXXXXXXXX"
                value={editMethodForm.phone_number}
                onChange={(e) => setEditMethodForm({ ...editMethodForm, phone_number: e.target.value })}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditMethodModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={actionLoading}
            >
              {actionLoading ? 'Saving...' : 'Save Preferred Method'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MARK INCOMING REQUEST AS PAID MODAL */}
      <Modal
        isOpen={resolveModalOpen}
        onClose={() => setResolveModalOpen(false)}
        title="Mark Withdrawal Request as Paid"
      >
        {selectedWithdrawal && (
          <form onSubmit={handleResolveSubmit}>
            <div style={{ padding: '14px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Disbursing payout to:</div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{selectedWithdrawal.doctor_name}</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#16a34a', marginTop: '4px' }}>
                ৳{selectedWithdrawal.amount?.toFixed(2)} BDT
              </div>
              <div style={{ fontSize: '12px', color: '#334155', marginTop: '6px' }}>
                Payout Method: <strong>{selectedWithdrawal.payment_method?.toUpperCase()}</strong>
                {selectedWithdrawal.payment_method === 'bank' ? (
                  ` - Bank: ${selectedWithdrawal.account_details?.bank_name}, A/C: ${selectedWithdrawal.account_details?.account_number}`
                ) : (
                  ` - Phone: ${selectedWithdrawal.account_details?.phone_number}`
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
                placeholder="e.g. BKH98234710, TX_NAGAD_123, or EFT Ref No."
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
                {actionLoading ? 'Marking as Paid...' : 'Confirm & Mark as Paid'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
