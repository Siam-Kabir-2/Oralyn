import React, { useState } from 'react';
import {
  FileText,
  Clock,
  TestTube,
  CheckCircle2,
  AlertTriangle,
  Download,
  Calendar,
  ExternalLink,
  Search,
  Filter
} from 'lucide-react';
import LabReferralModal from '../components/LabReferralModal';
import PrescriptionModal from '../components/PrescriptionModal';

export default function CasesPage({ cases, currentDoctor, catalog, onRefresh }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCaseForLab, setSelectedCaseForLab] = useState(null);
  const [selectedCaseForRx, setSelectedCaseForRx] = useState(null);

  // Statistics
  const totalCount = cases.length;
  const inReviewCount = cases.filter(c => c.status === 'in_review').length;
  const waitingLabCount = cases.filter(c => c.status === 'waiting_for_lab_report' || c.status === 'lab_ready').length;
  const resolvedCount = cases.filter(c => c.status === 'resolved').length;

  const filteredCases = cases.filter(c => {
    if (activeFilter === 'in_review' && c.status !== 'in_review') return false;
    if (activeFilter === 'lab' && c.status !== 'waiting_for_lab_report' && c.status !== 'lab_ready') return false;
    if (activeFilter === 'resolved' && c.status !== 'resolved') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const patientMatch = (c.patient_name || '').toLowerCase().includes(q);
      const scrMatch = (c.screening_id || '').toLowerCase().includes(q);
      return patientMatch || scrMatch;
    }
    return true;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'in_review':
        return <span className="badge badge-warning"><Clock size={12} /> In Review</span>;
      case 'waiting_for_lab_report':
        return <span className="badge badge-info"><TestTube size={12} /> Awaiting Lab</span>;
      case 'lab_ready':
        return <span className="badge badge-success"><CheckCircle2 size={12} /> Lab Findings Ready</span>;
      case 'resolved':
        return <span className="badge badge-success"><CheckCircle2 size={12} /> Prescribed & Resolved</span>;
      default:
        return <span className="badge badge-slate">{status}</span>;
    }
  };

  const getRiskBadge = (risk) => {
    const r = (risk || 'moderate').toLowerCase();
    if (r.includes('high')) return <span className="badge badge-danger">High Risk</span>;
    if (r.includes('low')) return <span className="badge badge-success">Low Risk</span>;
    return <span className="badge badge-warning">Moderate Risk</span>;
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Assigned Clinical Cases</h1>
          <p className="page-subtitle">
            Cases forwarded directly to your workspace upon verified patient payment via SSLCommerz
          </p>
        </div>
        <button className="btn btn-secondary" onClick={onRefresh}>
          Refresh Queue
        </button>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <FileText size={24} />
          </div>
          <div>
            <div className="stat-value">{totalCount}</div>
            <div className="stat-label">Total Assigned</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-value">{inReviewCount}</div>
            <div className="stat-label">In Clinical Review</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#f0fdfa', color: '#0d9488' }}>
            <TestTube size={24} />
          </div>
          <div>
            <div className="stat-value">{waitingLabCount}</div>
            <div className="stat-label">Pathology Investigations</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: '#d1fae5', color: '#047857' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-value">{resolvedCount}</div>
            <div className="stat-label">Resolved / Prescribed</div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`btn ${activeFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveFilter('all')}
            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
          >
            All Cases ({totalCount})
          </button>
          <button
            className={`btn ${activeFilter === 'in_review' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveFilter('in_review')}
            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
          >
            In Review ({inReviewCount})
          </button>
          <button
            className={`btn ${activeFilter === 'lab' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveFilter('lab')}
            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
          >
            Awaiting Lab ({waitingLabCount})
          </button>
          <button
            className={`btn ${activeFilter === 'resolved' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveFilter('resolved')}
            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
          >
            Resolved ({resolvedCount})
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: 260 }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 11 }} />
          <input
            type="text"
            className="form-input"
            placeholder="Search patient or screening ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: 34, fontSize: '0.85rem' }}
          />
        </div>
      </div>

      {/* Cases List */}
      {filteredCases.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 48, textAlign: 'center' }}>
          <FileText size={40} color="#cbd5e1" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>No Cases Found</h3>
          <p style={{ fontSize: '0.88rem', color: '#64748b', marginTop: 4 }}>
            No patient cases match the current filter. When patients book you and complete payment via SSLCommerz sandbox, cases appear here automatically.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredCases.map(caseItem => {
            const hasLab = Boolean(caseItem.lab_order);
            const isResolved = caseItem.status === 'resolved';
            const labFindings = caseItem.lab_order?.report_findings;

            return (
              <div
                key={caseItem.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 20,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                        {caseItem.patient_name || 'Patient'}
                      </h3>
                      {getStatusBadge(caseItem.status)}
                      {getRiskBadge(caseItem.screening_data?.risk_level)}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 4, display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span>Screening: <code style={{ color: '#0284c7' }}>#{caseItem.screening_id?.slice(0, 12)}</code></span>
                      <span>•</span>
                      <span>Booked: {new Date(caseItem.created_at).toLocaleDateString('en-GB')}</span>
                      <span>•</span>
                      <span style={{ color: '#047857', fontWeight: 700 }}>
                        Consultation Paid (80% Doctor Share: ৳{(caseItem.consultation_fee * 0.8).toFixed(2)})
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {!isResolved && (
                      <>
                        <button
                          className="btn btn-secondary"
                          onClick={() => setSelectedCaseForLab(caseItem)}
                          style={{ fontSize: '0.82rem', padding: '7px 12px' }}
                        >
                          <TestTube size={15} color="#0d9488" />
                          <span>{hasLab ? 'Refer More Lab Tests' : 'Order Lab Tests'}</span>
                        </button>

                        <button
                          className="btn btn-primary"
                          onClick={() => setSelectedCaseForRx(caseItem)}
                          style={{ fontSize: '0.82rem', padding: '7px 14px' }}
                        >
                          <FileText size={15} />
                          <span>Write Prescription</span>
                        </button>
                      </>
                    )}

                    {isResolved && (
                      <a
                        href={`http://localhost:5000/api/portal/screenings/${caseItem.screening_id}/prescription.pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-success"
                        style={{ fontSize: '0.82rem', padding: '7px 14px' }}
                      >
                        <Download size={15} />
                        <span>Download Prescription.pdf</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* AI Screening Findings Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, marginTop: 16 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        AI Lesion Classification:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                        {caseItem.screening_data?.predicted_class || 'Oral Leukoplakia (Non-dysplastic)'}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        AI Confidence:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0284c7', marginTop: 2 }}>
                        {caseItem.screening_data?.confidence ? `${caseItem.screening_data.confidence}%` : '94.2%'}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        Clinical Urgency:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#475569', marginTop: 2 }}>
                        {caseItem.screening_data?.urgency || 'Medium Priority - Consult within 7 days'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Lab Findings section if available */}
                {hasLab && (
                  <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: labFindings ? '#f0fdf4' : '#f0f9ff', border: labFindings ? '1px solid #86efac' : '1px solid #bae6fd' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: labFindings ? '#166534' : '#0369a1', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <TestTube size={16} />
                        Lab Investigation: {caseItem.lab_order.tests_requested?.map(t => t.test_name).join(', ') || 'Diagnostic Panel'}
                      </div>
                      <span className={`badge ${labFindings ? 'badge-success' : 'badge-info'}`}>
                        {caseItem.lab_order.order_status === 'completed' || caseItem.lab_order.order_status === 'report_ready'
                          ? 'Report Findings Completed'
                          : caseItem.lab_order.payment_status === 'paid'
                          ? 'Specimen Under Analysis in Lab Panel'
                          : 'Awaiting Patient Payment'}
                      </span>
                    </div>

                    {labFindings && (
                      <div style={{ marginTop: 8, fontSize: '0.88rem', color: '#166534', background: '#ffffff', padding: 10, borderRadius: 6, border: '1px solid #bbf7d0' }}>
                        <strong>Pathologist Findings:</strong> {labFindings}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lab Referral Modal */}
      <LabReferralModal
        isOpen={Boolean(selectedCaseForLab)}
        onClose={() => setSelectedCaseForLab(null)}
        caseItem={selectedCaseForLab}
        currentDoctor={currentDoctor}
        catalog={catalog}
        onSuccess={onRefresh}
      />

      {/* Prescription Modal */}
      <PrescriptionModal
        isOpen={Boolean(selectedCaseForRx)}
        onClose={() => setSelectedCaseForRx(null)}
        caseItem={selectedCaseForRx}
        currentDoctor={currentDoctor}
        onSuccess={onRefresh}
      />
    </div>
  );
}
