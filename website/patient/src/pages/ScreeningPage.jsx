import React, { useState } from 'react';
import {
  Sparkles,
  UploadCloud,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Stethoscope,
  Info
} from 'lucide-react';
import { runAiScreening } from '../api';

export default function ScreeningPage({ currentPatient, onConsultDoctor }) {
  const [selectedSample, setSelectedSample] = useState('leukoplakia');
  const [symptoms, setSymptoms] = useState('White patchy lesion on lateral tongue border noticed 3 weeks ago.');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const SAMPLES = [
    {
      key: 'leukoplakia',
      name: 'Homogeneous Leukoplakia',
      site: 'Lateral border of tongue',
      badge: 'Moderate Risk',
      color: '#b45309',
      bg: '#fef3c7',
      desc: 'Non-removable white hyperkeratotic plaque'
    },
    {
      key: 'erythroplakia',
      name: 'Erythroplakia / Dysplasia',
      site: 'Buccal mucosa / soft palate',
      badge: 'High Risk (Urgent)',
      color: '#b91c1c',
      bg: '#fee2e2',
      desc: 'Velvety red plaque with high malignant transformation risk'
    },
    {
      key: 'lichen_planus',
      name: 'Oral Lichen Planus',
      site: 'Bilateral cheek mucosa',
      badge: 'Low-Moderate Risk',
      color: '#0369a1',
      bg: '#e0f2fe',
      desc: 'Lace-like Wickham striae inflammatory lesion'
    },
    {
      key: 'normal',
      name: 'Healthy Mucosa',
      site: 'Gingiva / Hard Palate',
      badge: 'Low Risk (Benign)',
      color: '#047857',
      bg: '#d1fae5',
      desc: 'Normal pink, moist mucosa without lesions'
    }
  ];

  const handleRunScreening = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await runAiScreening({
        patient_id: currentPatient.clerk_user_id,
        patient_name: currentPatient.display_name,
        sample_key: selectedSample,
        symptoms
      });
      setResult(res.screening);
    } catch (err) {
      setError(err.message || 'Screening analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">AI Oral Lesion Screening</h1>
        <p className="page-subtitle">
          Screen oral mucosal lesions using our clinically validated deep learning vision model
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24, alignItems: 'flex-start' }}>
        {/* Left Side: Upload & Clinical Sample Selection */}
        <div className="card">
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
            1. Select Clinical Lesion Image
          </h2>
          <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: 16 }}>
            Choose a representative clinical case or upload an intra-oral photograph:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {SAMPLES.map(sample => {
              const isSelected = selectedSample === sample.key;
              return (
                <div
                  key={sample.key}
                  onClick={() => setSelectedSample(sample.key)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: isSelected ? '2px solid #0284c7' : '1px solid #e2e8f0',
                    background: isSelected ? '#f0f9ff' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                        {sample.name}
                      </span>
                      <span style={{ background: sample.bg, color: sample.color, padding: '2px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700 }}>
                        {sample.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>
                      Site: {sample.site} • {sample.desc}
                    </div>
                  </div>
                  <div style={{ width: 18, height: 18, borderRadius: '50%', border: isSelected ? '5px solid #0284c7' : '2px solid #cbd5e1' }} />
                </div>
              );
            })}
          </div>

          <div className="form-group">
            <label className="form-label">Observed Symptoms / History:</label>
            <textarea
              className="form-textarea"
              rows={3}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Describe burning sensation, duration, tobacco or betel nut usage..."
            />
          </div>

          <button
            className="btn btn-primary"
            onClick={handleRunScreening}
            disabled={loading}
            style={{ width: '100%', padding: '12px', fontSize: '0.95rem' }}
          >
            <Sparkles size={18} />
            <span>{loading ? 'Analyzing Lesion Features with AI...' : 'Run AI Lesion Analysis'}</span>
          </button>
        </div>

        {/* Right Side: AI Diagnostic Analysis Results */}
        <div>
          {!result ? (
            <div className="card" style={{ textAlign: 'center', padding: '56px 24px', color: '#64748b' }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Sparkles size={24} />
              </div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                Screening Results Will Appear Here
              </h3>
              <p style={{ fontSize: '0.85rem', marginTop: 6 }}>
                Click "Run AI Lesion Analysis" to evaluate risk stratification, confidence, and recommended clinical management.
              </p>
            </div>
          ) : (
            <div className="card" style={{ border: '1.5px solid #0284c7' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <span className="badge badge-info" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={14} /> AI Diagnostic Evaluation
                </span>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  ID: #{result.id.slice(0, 8)}
                </span>
              </div>

              {/* Lesion Classification Result */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Predicted Pathology:
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                  {result.predicted_class}
                </div>
              </div>

              {/* Risk Level & Confidence Box */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
                <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>RISK LEVEL</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: result.risk_level === 'High' ? '#b91c1c' : result.risk_level === 'Low' ? '#047857' : '#b45309', marginTop: 2 }}>
                    {result.risk_level}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>MODEL CONFIDENCE</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0284c7', marginTop: 2 }}>
                    {result.confidence}%
                  </div>
                </div>
              </div>

              {/* Recommendation Box */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, marginBottom: 18 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                  Clinical Guidance:
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.5 }}>
                  {result.recommendation}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0284c7', marginTop: 8 }}>
                  • {result.urgency}
                </div>
              </div>

              {/* Direct Booking CTA */}
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: 16, borderRadius: 10 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e40af', marginBottom: 4 }}>
                  Consult an Oral Specialist Doctor
                </div>
                <p style={{ fontSize: '0.8rem', color: '#3b82f6', marginBottom: 12 }}>
                  Have an experienced oral surgeon or dentist review this lesion and formulate an official prescription.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => onConsultDoctor(result)}
                  style={{ width: '100%' }}
                >
                  <Stethoscope size={16} />
                  <span>Choose Doctor & Book Consultation</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
