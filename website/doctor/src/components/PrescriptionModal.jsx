import React, { useState } from 'react';
import { X, FileText, Plus, Trash2, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { issueCasePrescription } from '../api';

export default function PrescriptionModal({ isOpen, onClose, caseItem, currentDoctor, onSuccess }) {
  if (!isOpen || !caseItem) return null;

  const [diagnosis, setDiagnosis] = useState(
    caseItem.screening_data?.predicted_class || 'Oral mucosal leukoplakia without severe dysplasia'
  );
  const [medications, setMedications] = useState([
    {
      name: 'Triamcinolone Acetonide 0.1% Oral Paste',
      dosage: 'Apply thin film to lesion',
      frequency: 'TDS (after meals)',
      instructions: 'Do not eat or drink for 30 minutes after application'
    },
    {
      name: 'Chlorhexidine Gluconate 0.2% Oral Rinse',
      dosage: '10 ml rinse for 60 seconds',
      frequency: 'BD x 7 days',
      instructions: 'Swish and spit, do not swallow'
    }
  ]);
  const [clinicalAdvice, setClinicalAdvice] = useState(
    'Maintain strict oral hygiene. Complete cessation of tobacco, betel nut, and alcohol consumption. Avoid spicy, hot foods.'
  );
  const [nextFollowUp, setNextFollowUp] = useState('2 weeks for clinical re-evaluation');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const addMedication = () => {
    setMedications([
      ...medications,
      { name: '', dosage: '', frequency: '', instructions: '' }
    ]);
  };

  const updateMedication = (index, field, value) => {
    const updated = [...medications];
    updated[index][field] = value;
    setMedications(updated);
  };

  const removeMedication = (index) => {
    if (medications.length > 1) {
      setMedications(medications.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await issueCasePrescription(currentDoctor.clerk_user_id, caseItem.id, {
        diagnosis,
        medications: medications.filter(m => m.name.trim()),
        clinical_advice: clinicalAdvice,
        next_follow_up: nextFollowUp
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to issue prescription');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 720 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#e0f2fe', border: '1px solid #bae6fd', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284c7' }}>
              <FileText size={20} />
            </div>
            <div>
              <div className="modal-title">Formulate Digital Clinical Prescription</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Patient: {caseItem.patient_name} • Screening #{caseItem.screening_id?.slice(0, 8)}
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

            {/* Lab Findings Banner if available */}
            {caseItem.lab_order && (
              <div style={{ background: '#fefce8', border: '1px solid #fef08a', padding: 14, borderRadius: 8, marginBottom: 16 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#854d0e', marginBottom: 4 }}>
                  🔬 Pathology Lab Findings:
                </div>
                <div style={{ fontSize: '0.88rem', color: '#713f12' }}>
                  {caseItem.lab_order.report_findings || 'Lab specimen evaluated. Epithelial cells show regular maturation without overt anaplasia.'}
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Primary Clinical Diagnosis:</label>
              <input
                type="text"
                className="form-input"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                required
                placeholder="e.g. Oral Leukoplakia (Non-dysplastic)"
              />
            </div>

            {/* Medications List */}
            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <label className="form-label" style={{ margin: 0 }}>Medications & Pharmacotherapy (Rx):</label>
                <button
                  type="button"
                  onClick={addMedication}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    background: '#e0f2fe',
                    color: '#0284c7',
                    border: 'none',
                    padding: '4px 10px',
                    borderRadius: 6,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={14} /> Add Medicine
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {medications.map((med, idx) => (
                  <div key={idx} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr auto', gap: 8, alignItems: 'center' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Drug / Medicine Name"
                        value={med.name}
                        onChange={(e) => updateMedication(idx, 'name', e.target.value)}
                        style={{ fontSize: '0.85rem', padding: '8px 10px' }}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Dosage"
                        value={med.dosage}
                        onChange={(e) => updateMedication(idx, 'dosage', e.target.value)}
                        style={{ fontSize: '0.85rem', padding: '8px 10px' }}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Frequency"
                        value={med.frequency}
                        onChange={(e) => updateMedication(idx, 'frequency', e.target.value)}
                        style={{ fontSize: '0.85rem', padding: '8px 10px' }}
                      />
                      <button
                        type="button"
                        onClick={() => removeMedication(idx)}
                        style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Special Instructions (e.g. Rinse after meals, do not swallow)"
                      value={med.instructions}
                      onChange={(e) => updateMedication(idx, 'instructions', e.target.value)}
                      style={{ fontSize: '0.82rem', padding: '6px 10px', marginTop: 6 }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Clinical Advice & Patient Care Instructions:</label>
              <textarea
                className="form-textarea"
                rows={2}
                value={clinicalAdvice}
                onChange={(e) => setClinicalAdvice(e.target.value)}
                placeholder="Lifestyle modifications, oral care recommendations..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Next Follow-Up Schedule:</label>
              <input
                type="text"
                className="form-input"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                placeholder="e.g. 2 weeks for clinical review"
              />
            </div>

            {/* Electronic Signature Info */}
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
              <ShieldCheck size={20} color="#15803d" />
              <div style={{ fontSize: '0.8rem', color: '#166534' }}>
                Will be digitally signed by <strong>{currentDoctor.display_name}</strong> ({currentDoctor.registration_reference}). Case will automatically mark as <strong>Resolved</strong>.
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Generating Prescription PDF...' : 'Issue Prescription & Resolve Case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
