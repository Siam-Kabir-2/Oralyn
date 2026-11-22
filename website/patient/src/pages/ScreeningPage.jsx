import React, { useState, useRef, useEffect } from 'react';
import { runAiScreening, fetchDiseasesCatalog } from '../api';

export default function ScreeningPage({ currentPatient, onConsultDoctor }) {
  const [activeMode, setActiveMode] = useState('upload'); // 'upload' | 'camera' | 'manual_test'
  const [capturedImage, setCapturedImage] = useState(null);
  const [symptoms, setSymptoms] = useState('');
  const [selectedDisease, setSelectedDisease] = useState(null);
  const [diseasesCatalog, setDiseasesCatalog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [imageTab, setImageTab] = useState('original'); // 'original' | 'gradcam'

  // Camera stream state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  useEffect(() => {
    // Load disease catalog for manual testing option
    fetchDiseasesCatalog()
      .then(res => {
        if (res.diseases) setDiseasesCatalog(res.diseases);
      })
      .catch(err => console.warn('Could not load disease catalog:', err.message));
  }, []);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (err) {
      setCameraError('Unable to access camera. Please allow webcam permissions or upload an image file.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedImage(dataUrl);
    stopCamera();
  };

  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      setCapturedImage(uploadEvent.target.result);
    };
    reader.readAsDataURL(file);
  };

  const clearPhoto = () => {
    setCapturedImage(null);
    stopCamera();
  };

  // Run AI Screening via real backend vision model
  const handleAnalyzePhoto = async () => {
    if (!capturedImage) {
      setError('Please capture or upload an intra-oral lesion photo first.');
      return;
    }

    setLoading(true);
    setError(null);
    setImageTab('original');
    try {
      const res = await runAiScreening({
        patient_id: currentPatient?.clerk_user_id,
        patient_name: currentPatient?.display_name,
        image_data: capturedImage,
        symptoms: symptoms || 'Intra-oral photograph submitted for automated clinical risk screening.'
      });
      setResult(res.screening);
      if (res.screening?.gradcam?.available) {
        setImageTab('gradcam');
      }
    } catch (err) {
      setError(err.message || 'AI Screening analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Run Manual Disease Selection Testing Option
  const handleManualDiseaseSelect = async (diseaseKey) => {
    setSelectedDisease(diseaseKey);
    setLoading(true);
    setError(null);
    setImageTab('original');

    const disease = diseasesCatalog.find(d => d.key === diseaseKey);
    const simulatedSymptoms = disease ? disease.clinical_presentation : 'Manual disease testing simulation';
    setSymptoms(simulatedSymptoms);

    try {
      const res = await runAiScreening({
        patient_id: currentPatient?.clerk_user_id,
        patient_name: currentPatient?.display_name,
        manual_disease: diseaseKey,
        image_data: capturedImage || null,
        symptoms: simulatedSymptoms
      });
      setResult(res.screening);
      if (res.screening?.gradcam?.available) {
        setImageTab('gradcam');
      }
    } catch (err) {
      setError(err.message || 'Manual disease screening failed.');
    } finally {
      setLoading(false);
    }
  };

  const getRiskBadgeStyle = (level) => {
    const l = (level || '').toLowerCase();
    if (l === 'high') {
      return { background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' };
    }
    if (l === 'moderate' || l === 'low-moderate') {
      return { background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' };
    }
    return { background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' };
  };

  return (
    <div className="page-container" style={{ maxWidth: 1140, margin: '0 auto', padding: '24px 20px' }}>
      
      {/* Header */}
      <div style={{ marginBottom: 24, borderBottom: '1px solid #e2e8f0', paddingBottom: 16 }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: '0 0 6px' }}>
          Oral Lesion Screening & AI Risk Analysis
        </h1>
        <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>
          Intra-oral deep learning visual analysis powered by ResNet-50 SMART-OM 4-class classifier with Grad-CAM neural attention heatmaps.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.15fr', gap: 24, alignItems: 'flex-start' }}>
        
        {/* Left Column: Acquisition & Testing Options */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 20 }}>
          
          {/* Mode Selector Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: 18 }}>
            <button
              type="button"
              onClick={() => { setActiveMode('upload'); stopCamera(); setError(null); }}
              style={{
                flex: 1,
                padding: '10px 4px',
                background: 'transparent',
                border: 'none',
                borderBottom: activeMode === 'upload' ? '2px solid #0f172a' : '2px solid transparent',
                color: activeMode === 'upload' ? '#0f172a' : '#64748b',
                fontWeight: activeMode === 'upload' ? 700 : 500,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Upload Photo
            </button>
            <button
              type="button"
              onClick={() => { setActiveMode('camera'); startCamera(); setError(null); }}
              style={{
                flex: 1,
                padding: '10px 4px',
                background: 'transparent',
                border: 'none',
                borderBottom: activeMode === 'camera' ? '2px solid #0f172a' : '2px solid transparent',
                color: activeMode === 'camera' ? '#0f172a' : '#64748b',
                fontWeight: activeMode === 'camera' ? 700 : 500,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Camera Capture
            </button>
            <button
              type="button"
              onClick={() => { setActiveMode('manual_test'); stopCamera(); setError(null); }}
              style={{
                flex: 1,
                padding: '10px 4px',
                background: 'transparent',
                border: 'none',
                borderBottom: activeMode === 'manual_test' ? '2px solid #0f172a' : '2px solid transparent',
                color: activeMode === 'manual_test' ? '#0f172a' : '#64748b',
                fontWeight: activeMode === 'manual_test' ? 700 : 500,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Testing Mode (Manual)
            </button>
          </div>

          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '10px 12px', color: '#991b1b', fontSize: '0.82rem', marginBottom: 16 }}>
              {error}
            </div>
          )}

          {/* Mode 1: File Upload */}
          {activeMode === 'upload' && (
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                Select Lesion Photograph:
              </div>

              {!capturedImage ? (
                <label
                  style={{
                    display: 'block',
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: 8,
                    padding: '36px 16px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: '#f8fafc',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                  />
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                    Click to browse or drop an intra-oral image
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
                    Supported formats: PNG, JPG, JPEG, WEBP (Max 20MB)
                  </div>
                </label>
              ) : (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ position: 'relative', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#000000' }}>
                    <img
                      src={capturedImage}
                      alt="Oral lesion capture"
                      style={{ width: '100%', maxHeight: 260, objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Photo attached ready for deep learning scan</span>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      style={{ fontSize: '0.78rem', color: '#b91c1c', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Remove Photo
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode 2: Live Camera Capture */}
          {activeMode === 'camera' && (
            <div>
              {cameraError && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '10px 12px', color: '#991b1b', fontSize: '0.82rem', marginBottom: 14 }}>
                  {cameraError}
                </div>
              )}

              {!capturedImage ? (
                <div>
                  <div style={{ background: '#0f172a', borderRadius: 8, overflow: 'hidden', height: 260, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                    {!isCameraActive ? (
                      <button
                        type="button"
                        onClick={startCamera}
                        style={{ flex: 1, padding: '10px', background: '#0f172a', color: '#ffffff', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
                      >
                        Activate Camera
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={capturePhoto}
                        style={{ flex: 1, padding: '10px', background: '#0f172a', color: '#ffffff', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
                      >
                        Capture Lesion Snapshot
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ position: 'relative', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#000000' }}>
                    <img
                      src={capturedImage}
                      alt="Captured snapshot"
                      style={{ width: '100%', maxHeight: 260, objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Snapshot recorded</span>
                    <button
                      type="button"
                      onClick={() => { clearPhoto(); startCamera(); }}
                      style={{ fontSize: '0.78rem', color: '#b91c1c', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Retake Snapshot
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode 3: Manual Disease Selection Testing Option */}
          {activeMode === 'manual_test' && (
            <div>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '10px 12px', marginBottom: 14 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
                  Testing Mode: Select Condition Directly
                </div>
                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                  Calibrates the backend diagnostic model and test downstream clinical workflows (prescriptions, lab referrals, and doctor consultation fees).
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {diseasesCatalog.map(disease => {
                  const isSelected = selectedDisease === disease.key;
                  return (
                    <div
                      key={disease.key}
                      onClick={() => handleManualDiseaseSelect(disease.key)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 6,
                        border: isSelected ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
                        background: isSelected ? '#f1f5f9' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                          {disease.predicted_class}
                        </span>
                        <span style={{ ...getRiskBadgeStyle(disease.risk_level), padding: '1px 6px', borderRadius: 4, fontSize: '0.7rem', fontWeight: 700 }}>
                          {disease.risk_level} Risk
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Site: {disease.lesion_site} • Test: {disease.recommended_lab_name || 'Clinical Observation'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Symptoms and Submission Form (when in upload/camera mode) */}
          {activeMode !== 'manual_test' && (
            <div style={{ marginTop: 18 }}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                  Clinical Symptoms / Observations:
                </label>
                <textarea
                  rows={3}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Describe burning sensation, lesion duration, color, size, tobacco or betel nut usage..."
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: '0.84rem',
                    color: '#0f172a',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <button
                type="button"
                onClick={handleAnalyzePhoto}
                disabled={loading || !capturedImage}
                style={{
                  width: '100%',
                  padding: '11px',
                  background: loading || !capturedImage ? '#94a3b8' : '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: loading || !capturedImage ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? 'Scanning Pixels with ResNet-50 Model...' : 'Run Genuine AI Lesion Scan'}
              </button>
            </div>
          )}

        </div>

        {/* Right Column: AI Screening Report */}
        <div>
          {!result ? (
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                Deep Learning Model Output
              </div>
              <p style={{ fontSize: '0.82rem', margin: 0, lineHeight: 1.5 }}>
                Capture an intra-oral image, upload a photograph, or pick a condition in Testing Mode to view the genuine optical analysis, Grad-CAM attention heatmap, and diagnostic evaluation.
              </p>
            </div>
          ) : (
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: 22, boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
              
              {/* Report Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', fontWeight: 700 }}>
                    Oralyn Biophotonic Clinical Evaluation
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Model: {result.model?.primary || 'ResNet50 SMART-OM'} • Case: #{result.id.slice(0, 8)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ ...getRiskBadgeStyle(result.risk_level), padding: '3px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 700 }}>
                    [{result.screening_status || `${result.risk_level} Risk`}]
                  </span>
                </div>
              </div>

              {/* Image Preview with Grad-CAM Toggle */}
              {result.image_url && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: 8 }}>
                    <button
                      type="button"
                      onClick={() => setImageTab('original')}
                      style={{
                        padding: '6px 12px',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: imageTab === 'original' ? '2px solid #0f172a' : '2px solid transparent',
                        color: imageTab === 'original' ? '#0f172a' : '#64748b',
                        fontWeight: imageTab === 'original' ? 700 : 500,
                        fontSize: '0.78rem',
                        cursor: 'pointer'
                      }}
                    >
                      Intra-Oral Photograph
                    </button>
                    {result.gradcam?.available && result.gradcam?.image_base64 && (
                      <button
                        type="button"
                        onClick={() => setImageTab('gradcam')}
                        style={{
                          padding: '6px 12px',
                          background: 'transparent',
                          border: 'none',
                          borderBottom: imageTab === 'gradcam' ? '2px solid #0284c7' : '2px solid transparent',
                          color: imageTab === 'gradcam' ? '#0284c7' : '#64748b',
                          fontWeight: imageTab === 'gradcam' ? 700 : 500,
                          fontSize: '0.78rem',
                          cursor: 'pointer'
                        }}
                      >
                        Grad-CAM Attention Heatmap
                      </button>
                    )}
                  </div>

                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', height: 180, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {imageTab === 'gradcam' && result.gradcam?.image_base64 ? (
                      <img
                        src={result.gradcam.image_base64}
                        alt="Grad-CAM Neural Attention Heatmap"
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                      />
                    ) : (
                      <img
                        src={result.image_url}
                        alt="Analyzed lesion preview"
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                      />
                    )}
                  </div>
                  {imageTab === 'gradcam' && (
                    <div style={{ fontSize: '0.72rem', color: '#0369a1', marginTop: 4 }}>
                      Neural activation map highlights tissue areas exhibiting focal architectural and chromatic variation.
                    </div>
                  )}
                </div>
              )}

              {/* Diagnosis Block */}
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', color: '#64748b', fontWeight: 700 }}>
                  Primary Classification:
                </div>
                <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                  {result.predicted_class}
                </div>
              </div>

              {/* Probability Distribution & Cancer Verification */}
              {result.primary_predictions && result.primary_predictions.length > 0 && (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '10px 12px', marginBottom: 12 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
                    SMART-OM 4-Class Probability Distribution:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {result.primary_predictions.map(p => {
                      const pct = Math.round(p.score * 100);
                      const isTop = p.class === result.primary_prediction;
                      return (
                        <div key={p.class} style={{ fontSize: '0.76rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                            <span style={{ fontWeight: isTop ? 700 : 500, color: isTop ? '#0f172a' : '#64748b' }}>
                              {p.class.replace(/_/g, ' ')}
                            </span>
                            <span style={{ fontWeight: 700, color: isTop ? '#0284c7' : '#64748b' }}>{pct}%</span>
                          </div>
                          <div style={{ height: 4, background: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: isTop ? '#0f172a' : '#94a3b8' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {result.cancer_verification?.performed && (
                    <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0f172a' }}>
                        BMIOCD Binary Cancer Verification:
                      </span>
                      <span style={{
                        padding: '1px 6px',
                        borderRadius: 4,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: result.cancer_verification.prediction === 'Cancer' ? '#fef2f2' : '#f0fdf4',
                        color: result.cancer_verification.prediction === 'Cancer' ? '#991b1b' : '#166534',
                        border: result.cancer_verification.prediction === 'Cancer' ? '1px solid #fecaca' : '1px solid #bbf7d0'
                      }}>
                        {result.cancer_verification.prediction} (Confidence: {Math.round((result.cancer_verification.score || 0.8) * 100)}%)
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Biophotonic Image Metrics (Genuine Pixel Measurements) */}
              {result.biophotonic_metrics && (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '8px 12px', marginBottom: 12 }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
                    Measured Image Pixel Parameters:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px', fontSize: '0.75rem', color: '#475569' }}>
                    <div>Erythema Index: <strong>{result.biophotonic_metrics.average_erythema}</strong></div>
                    <div>Peak Erythema: <strong>{result.biophotonic_metrics.peak_erythema}</strong></div>
                    <div>Hyperkeratosis Opacity: <strong>{result.biophotonic_metrics.hyperkeratosis_density_pct}%</strong></div>
                    <div>Spatial Entropy: <strong>{result.biophotonic_metrics.spatial_entropy}</strong></div>
                  </div>
                </div>
              )}

              {/* Clinical Correlate & Lab Referral */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '10px 12px', marginBottom: 12 }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
                  Anatomical Site & Correlate:
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.4 }}>
                  {result.lesion_site || 'Lateral oral mucosa'}
                </div>

                {result.recommended_lab_name && (
                  <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0f172a' }}>
                      Recommended Diagnostic Test:
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#0369a1', fontWeight: 600 }}>
                      {result.recommended_lab_name}
                    </div>
                  </div>
                )}
              </div>

              {/* Guidance & Urgency */}
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
                  Clinical Recommendation:
                </div>
                <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.4 }}>
                  {result.recommendation}
                </div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0284c7', marginTop: 4 }}>
                  Triage Status: {result.urgency}
                </div>
              </div>

              {/* Action Button: Book Doctor */}
              <button
                type="button"
                onClick={() => onConsultDoctor(result)}
                style={{
                  width: '100%',
                  padding: '11px',
                  background: '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 6,
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                Proceed to Specialist Doctor Consultation
              </button>

            </div>
          )}
        </div>

      </div>
    </div>
  );
}
