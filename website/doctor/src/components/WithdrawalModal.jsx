import React, { useState } from 'react';
import { X, Wallet, ArrowDownRight, AlertCircle } from 'lucide-react';
import { requestDoctorWithdrawal } from '../api';

export default function WithdrawalModal({ isOpen, onClose, currentDoctor, earnings, onSuccess }) {
  if (!isOpen) return null;

  const [paymentMethod, setPaymentMethod] = useState(
    earnings?.preferred_payment_method?.method || 'bkash'
  );
  const [accountNumber, setAccountNumber] = useState(
    earnings?.preferred_payment_method?.account_number || ''
  );
  const [amount, setAmount] = useState(earnings?.available_balance || 0);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const maxAmount = earnings?.available_balance || 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      setError('Please enter a valid amount.');
      return;
    }
    if (val > maxAmount) {
      setError(`Requested amount exceeds available balance (৳${maxAmount} BDT).`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await requestDoctorWithdrawal(currentDoctor.clerk_user_id, {
        doctor_name: currentDoctor.display_name,
        amount: val,
        payment_method: paymentMethod,
        account_details: {
          account_number: accountNumber,
          payout_method: paymentMethod
        },
        notes
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit withdrawal request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
              <Wallet size={20} />
            </div>
            <div>
              <div className="modal-title">Request Due Payout</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Disbursed by Superadmin to your preferred account
              </div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', padding: 12, borderRadius: 8, color: '#b91c1c', fontSize: '0.85rem', marginBottom: 16 }}>
                {error}
              </div>
            )}

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Available Due Balance:</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                ৳{maxAmount.toFixed(2)} <span style={{ fontSize: '0.9rem', color: '#64748b' }}>BDT</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Payment Method:</label>
              <select
                className="form-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="bkash">bKash (Mobile Financial Services)</option>
                <option value="nagad">Nagad (Post Office MFS)</option>
                <option value="rocket">Rocket (DBBL MFS)</option>
                <option value="bank">Direct Bank Transfer</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Account / Mobile Number:</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 017XXXXXXXX or Bank Account Details"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label className="form-label" style={{ margin: 0 }}>Withdrawal Amount (BDT):</label>
                <button
                  type="button"
                  onClick={() => setAmount(maxAmount)}
                  style={{ background: 'transparent', border: 'none', color: '#0284c7', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Max (৳{maxAmount})
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                max={maxAmount}
                className="form-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Notes for Admin (Optional):</label>
              <input
                type="text"
                className="form-input"
                placeholder="Reference or routing notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || maxAmount <= 0}>
              {loading ? 'Submitting Request...' : 'Send Withdrawal Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
