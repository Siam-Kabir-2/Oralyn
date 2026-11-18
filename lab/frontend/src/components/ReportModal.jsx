import React, { useState } from 'react';
import { X, Send, AlertCircle, FileText } from 'lucide-react';
import { submitReport } from '../api';

export default function ReportModal({ order, onClose, onSuccess }) {
  const [technicianName, setTechnicianName] = useState(order?.technician_name || 'Dr. H. Rahman, M.D. (Oral Pathologist)');
  const [specimenNotes, setSpecimenNotes] = useState('');
  const [reportFindings, setReportFindings] = useState('');
  const [diagnosisImpression, setDiagnosisImpression] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reportFindings.trim() || !diagnosisImpression.trim()) {
      setError('Please provide both microscopic findings and diagnostic impression.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await submitReport(order.id, {
        report_findings: reportFindings,
        report_summary: diagnosisImpression,
        diagnosis_impression: diagnosisImpression,
        specimen_notes: specimenNotes,
        technician_name: technicianName
      });
      onSuccess();
    } catch (err) {
      setError(err.message || 'Failed to submit report');
    } finally {
      setLoading(false);
    }
  };

  const testsList = Array.isArray(order?.tests_requested)
    ? order.tests_requested.map(t => typeof t === 'string' ? t : t.test_name).join(', ')
    : 'Standard Oral Examination';

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 680 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileText size={20} color="var(--primary)" />
            <div>
              <h3>Submit Pathology Report</h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Order #{order.id} &bull; Patient: {order.patient_name || order.patient_id}
              </div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="modal-body">
            {error && (
              <div style={{ padding: '10px 14px', background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 8, color: '#b91c1c', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border-color)', fontSize: '0.8rem' }}>
              <div style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>Requested Investigation:</div>
              <div style={{ color: 'var(--primary)', fontWeight: 500 }}>{testsList}</div>
              {order.clinical_notes && (
                <div style={{ marginTop: 6, color: 'var(--text-muted)' }}>
                  <strong>Doctor Notes:</strong> {order.clinical_notes}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Reporting Pathologist / Technician Name</label>
              <input
                type="text"
                className="form-control"
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Specimen Adequacy & Gross Description</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., Cytology smear satisfactory for evaluation. No cellular lysis."
                value={specimenNotes}
                onChange={(e) => setSpecimenNotes(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Microscopic Observations & Findings *</label>
              <textarea
                className="form-control"
                rows={4}
                placeholder="Detailed cytological / histopathological observations (e.g. hyperkeratinization, nuclear pleomorphism, chronic inflammatory infiltrate)..."
                value={reportFindings}
                onChange={(e) => setReportFindings(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Diagnostic Impression / Histological Conclusion *</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="e.g. Consistent with benign hyperkeratosis; no evidence of high-grade dysplasia or squamous cell carcinoma."
                value={diagnosisImpression}
                onChange={(e) => setDiagnosisImpression(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Send size={15} />
              {loading ? 'Submitting...' : 'Sign & Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
