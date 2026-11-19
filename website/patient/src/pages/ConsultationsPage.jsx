import React, { useState } from 'react';
import {
  FileText,
  Clock,
  TestTube,
  CheckCircle2,
  Download,
  CreditCard,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import LabPaymentModal from '../components/LabPaymentModal';
import { getPrescriptionPdfUrl } from '../api';

export default function ConsultationsPage({ cases, currentPatient, onRefresh }) {
  const [selectedCaseForLabPay, setSelectedCaseForLabPay] = useState(null);
  const [expandedCaseId, setExpandedCaseId] = useState(cases[0]?.id || null);

  const toggleExpand = (id) => {
    setExpandedCaseId(expandedCaseId === id ? null : id);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Consultations & Prescriptions</h1>
          <p className="page-subtitle">
            Track your doctor reviews, diagnostic lab orders, and download official clinical prescriptions
          </p>
        </div>
        <button className="btn btn-secondary" onClick={onRefresh}>
          Refresh Status
        </button>
      </div>

      {cases.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '56px 20px', color: '#64748b' }}>
          <FileText size={48} color="#cbd5e1" style={{ margin: '0 auto 16px' }} />
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
            No Consultations Yet
          </h3>
          <p style={{ fontSize: '0.88rem', marginTop: 6 }}>
            Run an AI screening or consult a verified doctor to start an active case.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {cases.map(caseItem => {
            const hasLab = Boolean(caseItem.lab_order);
            const isLabPaid = caseItem.lab_order?.payment_status === 'paid';
            const isLabReady = caseItem.lab_order?.order_status === 'completed' || caseItem.lab_order?.order_status === 'report_ready';
            const isResolved = caseItem.status === 'resolved' || Boolean(caseItem.prescription);
            const rx = caseItem.prescription;
            const isExpanded = expandedCaseId === caseItem.id;

            // Determine stepper step
            // 1: Booked & Paid
            // 2: Doctor Reviewing
            // 3: Lab Tests Ordered
            // 4: Lab Report Ready
            // 5: Prescription Issued & Resolved
            let step = 2;
            if (isResolved) step = 5;
            else if (isLabReady) step = 4;
            else if (hasLab) step = 3;

            return (
              <div key={caseItem.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Header Summary Bar */}
                <div
                  onClick={() => toggleExpand(caseItem.id)}
                  style={{
                    padding: '20px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    background: '#ffffff',
                    borderBottom: isExpanded ? '1px solid #e2e8f0' : 'none'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                        {caseItem.doctor_name || 'Dr. Specialist'}
                      </h3>
                      <span className={`badge ${isResolved ? 'badge-success' : hasLab ? 'badge-info' : 'badge-warning'}`}>
                        {isResolved ? 'Case Resolved' : hasLab ? (isLabReady ? 'Lab Report Ready' : 'Awaiting Lab') : 'In Clinical Review'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 4 }}>
                      Screening: <code>#{caseItem.screening_id?.slice(0, 10)}</code> • Booked on {new Date(caseItem.created_at).toLocaleDateString('en-GB')} • Fee Paid: ৳{caseItem.consultation_fee} BDT
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {isResolved && (
                      <a
                        href={getPrescriptionPdfUrl(caseItem.screening_id)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="btn btn-success"
                        style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                      >
                        <Download size={14} /> Download Prescription.pdf
                      </a>
                    )}
                    {isExpanded ? <ChevronUp size={20} color="#64748b" /> : <ChevronDown size={20} color="#64748b" />}
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ padding: 24, background: '#f8fafc' }}>
                    {/* 5-Step Clinical Progress Tracker */}
                    <div className="timeline">
                      <div className={`timeline-step ${step >= 1 ? 'completed' : ''}`}>
                        <div className="timeline-circle">1</div>
                        <div className="timeline-label">Screened & Booked</div>
                      </div>

                      <div className={`timeline-step ${step >= 2 ? (step > 2 ? 'completed' : 'active') : ''}`}>
                        <div className="timeline-circle">2</div>
                        <div className="timeline-label">Doctor Reviewing</div>
                      </div>

                      <div className={`timeline-step ${step >= 3 ? (step > 3 ? 'completed' : 'active') : ''}`}>
                        <div className="timeline-circle">3</div>
                        <div className="timeline-label">Lab Tests</div>
                      </div>

                      <div className={`timeline-step ${step >= 4 ? (step > 4 ? 'completed' : 'active') : ''}`}>
                        <div className="timeline-circle">4</div>
                        <div className="timeline-label">Lab Findings</div>
                      </div>

                      <div className={`timeline-step ${step >= 5 ? 'completed' : ''}`}>
                        <div className="timeline-circle">5</div>
                        <div className="timeline-label">Prescription Issued</div>
                      </div>
                    </div>

                    {/* Lab Referral Alert Box if Doctor ordered tests */}
                    {hasLab && (
                      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 18, marginTop: 24 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <TestTube size={20} color="#0d9488" />
                            <div>
                              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
                                Diagnostic Lab Referral from Doctor
                              </div>
                              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Tests: {caseItem.lab_order.tests_requested?.map(t => t.test_name).join(', ')}
                              </div>
                            </div>
                          </div>

                          {!isLabPaid ? (
                            <button
                              className="btn btn-primary"
                              onClick={() => setSelectedCaseForLabPay(caseItem)}
                              style={{ background: '#0d9488', fontSize: '0.82rem', padding: '7px 14px' }}
                            >
                              <CreditCard size={15} />
                              <span>Pay Lab Fee (৳{caseItem.lab_order.total_lab_fee} BDT) via SSLCommerz</span>
                            </button>
                          ) : (
                            <span className="badge badge-success">
                              <CheckCircle2 size={13} /> Lab Fee Paid
                            </span>
                          )}
                        </div>

                        {/* Lab findings if available */}
                        {caseItem.lab_order.report_findings && (
                          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 8, marginTop: 10 }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#166534', marginBottom: 2 }}>
                              Pathology Report Summary:
                            </div>
                            <div style={{ fontSize: '0.88rem', color: '#14532d' }}>
                              {caseItem.lab_order.report_findings}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Official Digital Prescription Card if issued */}
                    {rx && (
                      <div style={{ background: '#ffffff', border: '1.5px solid #0284c7', borderRadius: 12, padding: 24, marginTop: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 16, marginBottom: 16 }}>
                          <div>
                            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                              {rx.doctor_name || caseItem.doctor_name}
                            </div>
                            <div style={{ fontSize: '0.85rem', color: '#475569' }}>
                              {rx.doctor_title || 'Oral Medicine & Maxillofacial Specialist'}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 700, marginTop: 2 }}>
                              BMDC Registration: {rx.doctor_reg_no || 'Verified Clinician'}
                            </div>
                          </div>

                          <a
                            href={getPrescriptionPdfUrl(caseItem.screening_id)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-success"
                            style={{ fontSize: '0.85rem' }}
                          >
                            <Download size={16} /> Download Official Prescription.pdf
                          </a>
                        </div>

                        {/* Diagnosis */}
                        <div style={{ marginBottom: 18 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                            Clinical Diagnosis:
                          </div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0284c7', marginTop: 2 }}>
                            {rx.diagnosis}
                          </div>
                        </div>

                        {/* Medications (Rx) */}
                        <div style={{ marginBottom: 18 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                            Prescribed Medications (Rx):
                          </div>
                          <table className="custom-table" style={{ background: '#f8fafc' }}>
                            <thead>
                              <tr>
                                <th>Medicine</th>
                                <th>Dosage</th>
                                <th>Frequency</th>
                                <th>Instructions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(rx.medications || []).map((med, i) => (
                                <tr key={i}>
                                  <td style={{ fontWeight: 700, color: '#0f172a' }}>{med.name}</td>
                                  <td>{med.dosage}</td>
                                  <td>{med.frequency}</td>
                                  <td>{med.instructions || 'As advised'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Advice & Follow Up */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14 }}>
                          <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>CLINICAL ADVICE</div>
                            <div style={{ fontSize: '0.85rem', color: '#334155', marginTop: 4 }}>
                              {rx.clinical_advice || 'Maintain good oral hygiene. Refrain from tobacco and betel nut usage.'}
                            </div>
                          </div>

                          <div style={{ background: '#f0fdf4', padding: 12, borderRadius: 8, border: '1px solid #bbf7d0' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#166534' }}>NEXT FOLLOW-UP REVIEW</div>
                            <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#15803d', marginTop: 4 }}>
                              {rx.next_follow_up || '2 weeks'}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lab Payment Modal */}
      <LabPaymentModal
        isOpen={Boolean(selectedCaseForLabPay)}
        onClose={() => setSelectedCaseForLabPay(null)}
        caseItem={selectedCaseForLabPay}
        currentPatient={currentPatient}
        onSuccess={onRefresh}
      />
    </div>
  );
}
