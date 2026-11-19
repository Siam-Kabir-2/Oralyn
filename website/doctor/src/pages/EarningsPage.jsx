import React, { useState } from 'react';
import {
  Wallet,
  TrendingUp,
  CreditCard,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Save
} from 'lucide-react';
import WithdrawalModal from '../components/WithdrawalModal';
import { updateDoctorPayoutMethod } from '../api';

export default function EarningsPage({ earnings, currentDoctor, onRefresh }) {
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false);
  const [isEditingMethod, setIsEditingMethod] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState(earnings?.preferred_payment_method?.method || 'bkash');
  const [accountNumber, setAccountNumber] = useState(earnings?.preferred_payment_method?.account_number || '');
  const [savingMethod, setSavingMethod] = useState(false);

  const handleSaveMethod = async () => {
    setSavingMethod(true);
    try {
      await updateDoctorPayoutMethod(currentDoctor.clerk_user_id, {
        method: payoutMethod,
        account_number: accountNumber
      });
      setIsEditingMethod(false);
      onRefresh();
    } catch (err) {
      alert(err.message || 'Failed to save payout method');
    } finally {
      setSavingMethod(false);
    }
  };

  const dueAmount = earnings?.due_amount || 0;
  const availableBalance = earnings?.available_balance || 0;
  const totalEarned = earnings?.total_earned || 0;
  const totalWithdrawn = earnings?.total_withdrawn || 0;
  const withdrawals = earnings?.withdrawals || [];
  const transactions = earnings?.transactions || [];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Earnings & Payouts</h1>
          <p className="page-subtitle">
            Automated financial split: 80% on consultations, 25% on pathology lab referrals
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setIsWithdrawalOpen(true)}
          disabled={availableBalance <= 0}
        >
          <ArrowUpRight size={16} />
          <span>Request Due Payout (৳{availableBalance.toFixed(2)})</span>
        </button>
      </div>

      {/* Financial Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="stat-value">৳{totalEarned.toFixed(2)}</div>
            <div className="stat-label">Total Earned (Gross)</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#dcfce7', color: '#16a34a' }}>
            <Wallet size={24} />
          </div>
          <div>
            <div className="stat-value" style={{ color: '#16a34a' }}>৳{dueAmount.toFixed(2)}</div>
            <div className="stat-label">Current Due Balance</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#f1f5f9', color: '#475569' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-value">৳{totalWithdrawn.toFixed(2)}</div>
            <div className="stat-label">Total Disbursed / Paid</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-value">৳{(earnings?.pending_withdrawn || 0).toFixed(2)}</div>
            <div className="stat-label">Pending Approval</div>
          </div>
        </div>
      </div>

      {/* Preferred Payment Method Card */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CreditCard size={20} color="#0284c7" />
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>Preferred Payout Method</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Admin uses this method to disburse your due balance directly</div>
            </div>
          </div>

          {!isEditingMethod ? (
            <button
              className="btn btn-secondary"
              onClick={() => {
                setPayoutMethod(earnings?.preferred_payment_method?.method || 'bkash');
                setAccountNumber(earnings?.preferred_payment_method?.account_number || '');
                setIsEditingMethod(true);
              }}
              style={{ fontSize: '0.82rem', padding: '6px 12px' }}
            >
              <Edit2 size={14} /> Edit Method
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={handleSaveMethod}
              disabled={savingMethod}
              style={{ fontSize: '0.82rem', padding: '6px 14px' }}
            >
              <Save size={14} /> {savingMethod ? 'Saving...' : 'Save Method'}
            </button>
          )}
        </div>

        {!isEditingMethod ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span className="badge badge-info" style={{ textTransform: 'uppercase', fontSize: '0.82rem' }}>
              {earnings?.preferred_payment_method?.method || 'bkash'}
            </span>
            <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
              Account: {earnings?.preferred_payment_method?.account_number || '01700000000'}
            </div>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>• Direct Payout Ready</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12, background: '#f8fafc', padding: 16, borderRadius: 8 }}>
            <div>
              <label className="form-label">Payment Channel:</label>
              <select
                className="form-select"
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
              >
                <option value="bkash">bKash (MFS)</option>
                <option value="nagad">Nagad (Post Office MFS)</option>
                <option value="rocket">Rocket (DBBL MFS)</option>
                <option value="bank">Direct Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="form-label">Account / Mobile Number:</label>
              <input
                type="text"
                className="form-input"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 017XXXXXXXX"
              />
            </div>
          </div>
        )}
      </div>

      {/* Payout & Withdrawal Requests History */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20, marginBottom: 24 }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', marginBottom: 14 }}>
          Withdrawal Requests & Payout Disbursals
        </h3>

        {withdrawals.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
            No withdrawal requests submitted yet. You can request a payout anytime your due balance is greater than ৳0.
          </div>
        ) : (
          <table className="custom-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Request ID</th>
                <th>Amount</th>
                <th>Payment Method</th>
                <th>Status</th>
                <th>Transaction Reference</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.map((w, idx) => (
                <tr key={w.id || idx}>
                  <td>{new Date(w.created_at || w.requested_at).toLocaleDateString('en-GB')}</td>
                  <td><code>#{w.id?.slice(0, 10)}</code></td>
                  <td style={{ fontWeight: 700, color: '#0f172a' }}>৳{parseFloat(w.amount).toFixed(2)}</td>
                  <td>
                    <span className="badge badge-slate" style={{ textTransform: 'uppercase' }}>
                      {w.payment_method}
                    </span>
                  </td>
                  <td>
                    {w.status === 'resolved' || w.status === 'paid' ? (
                      <span className="badge badge-success"><CheckCircle2 size={12} /> Disbursed / Paid</span>
                    ) : (
                      <span className="badge badge-warning"><Clock size={12} /> Pending Approval</span>
                    )}
                  </td>
                  <td>
                    {w.resolution_trx_id || w.resolved_trx_id ? (
                      <code style={{ color: '#0284c7' }}>{w.resolution_trx_id || w.resolved_trx_id}</code>
                    ) : (
                      <span style={{ color: '#94a3b8' }}>Awaiting Admin TrxID</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Consultation & Lab Transactions Ledger */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', marginBottom: 14 }}>
          Earning Transactions Ledger (80% / 25%)
        </h3>

        {transactions.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
            No transaction records recorded yet.
          </div>
        ) : (
          <table className="custom-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Patient</th>
                <th>Gross Total</th>
                <th>Your Share</th>
                <th>Payment Gateway TrxID</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx, idx) => (
                <tr key={tx.id || idx}>
                  <td>{new Date(tx.created_at).toLocaleDateString('en-GB')}</td>
                  <td>
                    <span className={`badge ${tx.type === 'consultation_fee' ? 'badge-info' : 'badge-warning'}`}>
                      {tx.type === 'consultation_fee' ? 'Consultation (80%)' : 'Lab Referral (25%)'}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{tx.patient_name || 'Patient'}</td>
                  <td>৳{parseFloat(tx.total_amount).toFixed(2)}</td>
                  <td style={{ fontWeight: 800, color: '#16a34a' }}>
                    ৳{parseFloat(tx.doctor_share).toFixed(2)}
                  </td>
                  <td><code>{tx.gateway_tran_id || tx.id}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Withdrawal Modal */}
      <WithdrawalModal
        isOpen={isWithdrawalOpen}
        onClose={() => setIsWithdrawalOpen(false)}
        currentDoctor={currentDoctor}
        earnings={earnings}
        onSuccess={onRefresh}
      />
    </div>
  );
}
