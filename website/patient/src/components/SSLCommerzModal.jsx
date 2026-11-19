import React, { useState } from 'react';
import { X, ShieldCheck, CreditCard, Smartphone, Building, CheckCircle2 } from 'lucide-react';
import { confirmConsultation } from '../api';

export default function SSLCommerzModal({ isOpen, onClose, doctor, screening, currentPatient, onSuccess }) {
  if (!isOpen || !doctor) return null;

  const [paymentChannel, setPaymentChannel] = useState('bkash');
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [error, setError] = useState(null);

  const fee = doctor.consultation_fee || 500;
  const doctorShare = (fee * 0.8).toFixed(2);
  const platformShare = (fee * 0.2).toFixed(2);
  const tranId = `SSLCZ_CONS_${Date.now()}`;

  const handlePay = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await confirmConsultation({
        screening_id: screening?.id || `scr_${Date.now()}`,
        screening_data: screening || {},
        doctor_id: doctor.clerk_user_id,
        doctor_name: doctor.display_name,
        patient_id: currentPatient.clerk_user_id,
        patient_name: currentPatient.display_name,
        consultation_fee: fee,
        tran_id: tranId,
        val_id: `VAL_${Date.now()}`
      });

      setSuccessData(res);
      if (onSuccess) onSuccess(res.case);
    } catch (err) {
      setError(err.message || 'Payment confirmation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 520 }}>
        {/* Header */}
        <div style={{ background: '#f8fafc', padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTopLeftRadius: 14, borderTopRightRadius: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ background: '#0284c7', color: '#ffffff', padding: '3px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 800 }}>
              SSLCOMMERZ
            </span>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Developer Sandbox
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={18} />
          </button>
        </div>

        {!successData ? (
          <div>
            <div className="modal-body">
              {error && (
                <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', padding: 12, borderRadius: 8, color: '#b91c1c', fontSize: '0.85rem', marginBottom: 16 }}>
                  {error}
                </div>
              )}

              {/* Order Summary Box */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Consulting Doctor:</span>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>{doctor.display_name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Specialization:</span>
                  <span style={{ fontSize: '0.85rem', color: '#475569' }}>{doctor.specialization}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Transaction ID:</span>
                  <code style={{ fontSize: '0.78rem', color: '#0284c7' }}>{tranId}</code>
                </div>

                <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>Total Consultation Fee:</span>
                  <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0284c7' }}>৳{fee} <span style={{ fontSize: '0.8rem', color: '#64748b' }}>BDT</span></span>
                </div>
              </div>

              {/* Financial Split Info */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 8, marginBottom: 18 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#166534', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={16} /> Automated Financial Split Applied:
                </div>
                <div style={{ fontSize: '0.8rem', color: '#15803d', display: 'flex', justifyContent: 'space-between' }}>
                  <span>• Doctor Earnings (80%): <strong>৳{doctorShare} BDT</strong></span>
                  <span>• Platform Service (20%): <strong>৳{platformShare} BDT</strong></span>
                </div>
              </div>

              {/* Payment Methods */}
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
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>Visa / Master</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={onClose} disabled={loading}>
                Cancel
              </button>
              <button className="btn btn-success" onClick={handlePay} disabled={loading} style={{ minWidth: 200 }}>
                {loading ? 'Processing Sandbox Gateway...' : `✓ Pay ৳${fee} via SSLCommerz`}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="modal-body" style={{ textAlign: 'center', padding: '32px 24px' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#d1fae5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <CheckCircle2 size={32} />
              </div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>
                Payment Successful!
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#64748b', marginBottom: 20 }}>
                Your payment of <strong>৳{fee} BDT</strong> was verified. Your consultation case has been forwarded directly to <strong>{doctor.display_name}</strong>'s workspace.
              </p>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, textAlign: 'left', fontSize: '0.82rem', color: '#475569', marginBottom: 20 }}>
                <div style={{ marginBottom: 4 }}><strong>Transaction ID:</strong> <code>{tranId}</code></div>
                <div style={{ marginBottom: 4 }}><strong>Doctor Share (80%):</strong> ৳{doctorShare} BDT</div>
                <div><strong>Status:</strong> Case Active • In Clinical Review</div>
              </div>

              <button className="btn btn-primary" onClick={onClose} style={{ width: '100%' }}>
                Go to My Consultations
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
