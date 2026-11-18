import React from 'react';
import { X, CheckCircle, Clock, AlertTriangle, FileText, User, Calendar, CreditCard } from 'lucide-react';

export default function OrderDetailsModal({ order, onClose }) {
  if (!order) return null;

  const testsList = Array.isArray(order.tests_requested)
    ? order.tests_requested.map(t => typeof t === 'string' ? t : t.test_name).join(', ')
    : 'Standard Examination';

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div>
            <h3>Order #{order.id}</h3>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Registered on {new Date(order.created_at).toLocaleString()}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Status Banner */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border-color)' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Workflow Status</div>
              <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)', marginTop: 2 }}>
                {order.order_status === 'received_by_lab' && 'Received — Ready for Analysis'}
                {order.order_status === 'in_analysis' && 'In Analysis — Pathologist Testing'}
                {order.order_status === 'completed' && 'Completed — Report Finalized'}
                {order.order_status === 'awaiting_payment' && 'Awaiting Patient Payment'}
              </div>
            </div>
            <span className={`badge badge-${order.order_status}`}>
              {order.order_status}
            </span>
          </div>

          {/* Patient and Doctor */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ padding: '12px 14px', border: '1px solid var(--border-color)', borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                <User size={12} /> Patient Information
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: 4 }}>{order.patient_name || 'Patient'}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {order.patient_id}</div>
            </div>

            <div style={{ padding: '12px 14px', border: '1px solid var(--border-color)', borderRadius: 8 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                <User size={12} /> Referring Doctor
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: 4 }}>{order.doctor_name || 'Assigned Clinician'}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {order.doctor_id}</div>
            </div>
          </div>

          {/* Requested Investigations */}
          <div style={{ padding: '12px 14px', border: '1px solid var(--border-color)', borderRadius: 8 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 4 }}>
              Requested Tests
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--primary)' }}>{testsList}</div>
            {order.clinical_notes && (
              <div style={{ marginTop: 8, fontSize: '0.82rem', color: 'var(--text-main)', background: '#f8fafc', padding: '8px 10px', borderRadius: 6 }}>
                <strong>Clinical Notes from Doctor:</strong> {order.clinical_notes}
              </div>
            )}
          </div>

          {/* Financial Breakdown (25% Doctor / 75% Platform) */}
          <div style={{ padding: '12px 14px', border: '1px solid var(--border-color)', borderRadius: 8, background: '#f8fafc' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
              <CreditCard size={12} /> Financial Settlement (25/75 Split)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
              <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Total Lab Fee</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700 }}>BDT {order.total_lab_fee}</div>
              </div>
              <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Doctor 25% Share</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: order.doctor_commission_waived ? '#ef4444' : '#0f172a' }}>
                  {order.doctor_commission_waived ? 'BDT 0 (Waived)' : `BDT ${order.doctor_share}`}
                </div>
              </div>
              <div style={{ background: '#fff', padding: 8, borderRadius: 6, border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Platform 75% Share</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--primary)' }}>
                  BDT {order.platform_share}
                </div>
              </div>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
              Payment Status: <strong>{order.payment_status}</strong> {order.payment_tran_id && `(Ref: ${order.payment_tran_id})`}
            </div>
          </div>

          {/* Pathology Findings (If completed) */}
          {order.order_status === 'completed' && (
            <div style={{ padding: '14px', border: '1px solid #a7f3d0', background: '#f0fdf4', borderRadius: 8 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#065f46', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileText size={15} /> Final Pathology Report
              </div>
              <div style={{ fontSize: '0.82rem', marginBottom: 6 }}>
                <strong>Microscopic Findings:</strong>
                <p style={{ marginTop: 2, color: '#166534' }}>{order.report_findings}</p>
              </div>
              <div style={{ fontSize: '0.82rem', marginBottom: 6 }}>
                <strong>Diagnostic Conclusion:</strong>
                <p style={{ marginTop: 2, fontWeight: 600, color: '#065f46' }}>{order.report_summary}</p>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#15803d', marginTop: 8, borderTop: '1px dashed #bbf7d0', paddingTop: 6 }}>
                Signed by: <strong>{order.technician_name}</strong> &bull; Completed: {new Date(order.completed_at).toLocaleString()}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
