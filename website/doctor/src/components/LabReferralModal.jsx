import React, { useState } from 'react';
import { X, TestTube, CheckCircle, AlertCircle, HeartHandshake } from 'lucide-react';
import { referCaseToLab } from '../api';

export default function LabReferralModal({ isOpen, onClose, caseItem, currentDoctor, catalog, onSuccess }) {
  if (!isOpen || !caseItem) return null;

  const [selectedTests, setSelectedTests] = useState([catalog[0] || {
    test_code: 'CYTO_EXFOL',
    test_name: 'Oral Exfoliative Cytology',
    standard_fee: 1200
  }]);
  const [clinicalNotes, setClinicalNotes] = useState('Patient presents with mucosal lesion. Advise assessment for cellular atypia and dysplastic epithelial features.');
  const [waiveCommission, setWaiveCommission] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const toggleTest = (test) => {
    const exists = selectedTests.some(t => t.test_code === test.test_code);
    if (exists) {
      if (selectedTests.length > 1) {
        setSelectedTests(selectedTests.filter(t => t.test_code !== test.test_code));
      }
    } else {
      setSelectedTests([...selectedTests, test]);
    }
  };

  const totalFee = selectedTests.reduce((sum, t) => sum + (parseFloat(t.standard_fee) || 1200), 0);
  const doctorShare = waiveCommission ? 0.00 : parseFloat((totalFee * 0.25).toFixed(2));
  const platformShare = parseFloat((totalFee - doctorShare).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await referCaseToLab(currentDoctor.clerk_user_id, caseItem.id, {
        tests: selectedTests,
        clinical_notes: clinicalNotes,
        waive_commission: waiveCommission
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit lab referral');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f0fdfa', border: '1px solid #99f6e4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d9488' }}>
              <TestTube size={20} />
            </div>
            <div>
              <div className="modal-title">Order Pathology Lab Investigations</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Case: {caseItem.patient_name} • Screening #{caseItem.screening_id?.slice(0, 8)}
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

            <div className="form-group">
              <label className="form-label">Select Diagnostic Tests Required:</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {catalog.map(test => {
                  const isSelected = selectedTests.some(t => t.test_code === test.test_code);
                  return (
                    <div
                      key={test.test_code}
                      onClick={() => toggleTest(test)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderRadius: 8,
                        border: isSelected ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                        background: isSelected ? '#f0f9ff' : '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          style={{ accentColor: '#0284c7', width: 16, height: 16 }}
                        />
                        <div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                            {test.test_name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            Turnaround: {test.turnaround_hours}h • {test.description}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0284c7' }}>
                        ৳{test.standard_fee}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Clinical Indication / Instructions for Pathologist:</label>
              <textarea
                className="form-textarea"
                rows={3}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Specify lesion location, clinical impression, or special stains required..."
              />
            </div>

            {/* Doctor Commission Waiver */}
            <div style={{ background: waiveCommission ? '#f0fdf4' : '#f8fafc', border: waiveCommission ? '1px solid #86efac' : '1px solid #e2e8f0', padding: 14, borderRadius: 10, marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={waiveCommission}
                  onChange={(e) => setWaiveCommission(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#10b981', marginTop: 2 }}
                />
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <HeartHandshake size={16} color="#10b981" />
                    Waive My 25% Referral Commission (Charity / Compassionate Care)
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>
                    If checked, your 25% commission is waived (৳0 earned), helping minimize diagnostic burdens for patients.
                  </div>
                </div>
              </label>
            </div>

            {/* Financial Split Summary */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 6 }}>
                <span style={{ color: '#64748b' }}>Total Diagnostic Lab Fee:</span>
                <span style={{ fontWeight: 800, color: '#0f172a' }}>৳{totalFee.toFixed(2)} BDT</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 6 }}>
                <span style={{ color: '#64748b' }}>Doctor Referral Commission ({waiveCommission ? '0% Waived' : '25%'}):</span>
                <span style={{ fontWeight: 700, color: waiveCommission ? '#64748b' : '#047857' }}>
                  {waiveCommission ? '৳0.00 (Waived)' : `৳${doctorShare.toFixed(2)} BDT`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: '#64748b' }}>Platform Pathology Share ({waiveCommission ? '100%' : '75%'}):</span>
                <span style={{ fontWeight: 700, color: '#0284c7' }}>৳{platformShare.toFixed(2)} BDT</span>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Submitting Order...' : 'Send Referral to Lab Panel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
