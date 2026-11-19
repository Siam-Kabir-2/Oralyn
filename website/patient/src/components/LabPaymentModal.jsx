import React, { useState } from 'react';
import { X, TestTube, CheckCircle2, ShieldCheck, Smartphone, CreditCard } from 'lucide-react';
import { confirmLabPayment } from '../api';

export default function LabPaymentModal({ isOpen, onClose, caseItem, currentPatient, onSuccess }) {
  if (!isOpen || !caseItem || !caseItem.lab_order) return null;

  const [paymentChannel, setPaymentChannel] = useState('bkash');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  const order = caseItem.lab_order;
  const totalAmount = parseFloat(order.total_lab_fee) || 1200;
  const isWaived = Boolean(order.doctor_commission_waived);
  const doctorShare = isWaived ? 0.00 : parseFloat((totalAmount * 0.25).toFixed(2));
  const platformShare = parseFloat((totalAmount - doctorShare).toFixed(2));
  const tranId = `SSLCZ_LAB_${Date.now()}`;

  const handlePay = async () => {
    setLoading(true);
    setError(null);

    try {
      await confirmLabPayment({
        lab_order_id: order.id,
        screening_id: caseItem.screening_id,
        patient_id: currentPatient.clerk_user_id,
        patient_name: currentPatient.display_name,
        doctor_id: caseItem.doctor_id,
        doctor_name: caseItem.doctor_name,
        total_amount: totalAmount,
        doctor_commission_waived: isWaived,
        test_names: (order.tests_requested || []).map(t => t.test_name),
        tran_id: tranId,
        val_id: `VAL_LAB_${Date.now()}`
      });

      setSuccess(true);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Lab payment confirmation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 520 }}>
        <div style={{ background: '#f8fafc', padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ background: '#0d9488', color: '#ffffff', padding: '3px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 800 }}>
              SSLCOMMERZ
            </span>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Pathology Lab Checkout
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={18} />
          </button>
        </div>

        {!success ? (
          <div>
            <div className="modal-body">
              {error && (
                <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', padding: 12, borderRadius: 8, color: '#b91c1c', fontSize: '0.85rem', marginBottom: 16 }}>
                  {error}
                </div>
              )}

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16, marginBottom: 16 }}>
                <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: 4 }}>Tests Prescribed by Doctor:</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
                  {order.tests_requested?.map(t => t.test_name).join(', ') || 'Oral Exfoliative Cytology'}
                </div>

                <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>Total Diagnostic Lab Fee:</span>
                  <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0d9488' }}>৳{totalAmount.toFixed(2)} <span style={{ fontSize: '0.8rem', color: '#64748b' }}>BDT</span></span>
                </div>
              </div>

              {/* Fee Split Notification */}
              <div style={{ background: isWaived ? '#f0fdf4' : '#f0f9ff', border: isWaived ? '1px solid #86efac' : '1px solid #bae6fd', padding: 12, borderRadius: 8, marginBottom: 18 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: isWaived ? '#166534' : '#0369a1', marginBottom: 4 }}>
                  {isWaived ? '❤️ Doctor Compassion Waiver Applied (0% Doctor Commission)' : '⚖️ Diagnostic Fee Split (25% Doctor / 75% Platform):'}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
                  <span>• Doctor Referral Share: <strong>{isWaived ? '৳0.00 (Waived)' : `৳${doctorShare.toFixed(2)}`}</strong></span>
                  <span>• Pathology Lab Operations: <strong>৳{platformShare.toFixed(2)}</strong></span>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                  Select Sandbox Payment Method:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setPaymentChannel('bkash')}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: paymentChannel === 'bkash' ? '2px solid #e11d48' : '1px solid #e2e8f0',
                      background: paymentChannel === 'bkash' ? '#fff1f2' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    <Smartphone size={20} color="#e11d48" style={{ margin: '0 auto 4px' }} />
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>bKash</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentChannel('nagad')}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: paymentChannel === 'nagad' ? '2px solid #ea580c' : '1px solid #e2e8f0',
                      background: paymentChannel === 'nagad' ? '#fff7ed' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    <Smartphone size={20} color="#ea580c" style={{ margin: '0 auto 4px' }} />
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>Nagad</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentChannel('card')}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: paymentChannel === 'card' ? '2px solid #0284c7' : '1px solid #e2e8f0',
                      background: paymentChannel === 'card' ? '#f0f9ff' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    <CreditCard size={20} color="#0284c7" style={{ margin: '0 auto 4px' }} />
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>Card</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={onClose} disabled={loading}>
                Cancel
              </button>
              <button className="btn btn-success" onClick={handlePay} disabled={loading} style={{ minWidth: 200 }}>
                {loading ? 'Processing Sandbox Gateway...' : `✓ Pay ৳${totalAmount} via SSLCommerz`}
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body" style={{ textAlign: 'center', padding: '32px 24px' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#d1fae5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <CheckCircle2 size={32} />
            </div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>
              Lab Fee Paid Successfully!
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#64748b', marginBottom: 20 }}>
              Payment of <strong>৳{totalAmount.toFixed(2)} BDT</strong> confirmed. The Pathology Lab Panel has received your case and begun specimen investigation.
            </p>
            <button className="btn btn-primary" onClick={onClose} style={{ width: '100%' }}>
              Back to My Consultations
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
