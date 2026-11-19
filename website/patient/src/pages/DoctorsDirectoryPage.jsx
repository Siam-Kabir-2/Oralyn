import React, { useState } from 'react';
import {
  Stethoscope,
  ShieldCheck,
  Building,
  Award,
  CreditCard,
  Search,
  CheckCircle2
} from 'lucide-react';
import SSLCommerzModal from '../components/SSLCommerzModal';

export default function DoctorsDirectoryPage({ doctors, currentPatient, activeScreening, onBookingComplete }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState(null);

  const filteredDoctors = doctors.filter(doc => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (doc.display_name || '').toLowerCase().includes(q) ||
      (doc.specialization || '').toLowerCase().includes(q) ||
      (doc.workplace || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Oral Specialist Doctors</h1>
          <p className="page-subtitle">
            BMDC-verified clinicians available for online consultation, clinical review, and digital prescription
          </p>
        </div>
      </div>

      {/* Notice if patient has an active screening */}
      {activeScreening && (
        <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: 14, marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0369a1' }}>
              Attaching Recent Screening: {activeScreening.predicted_class}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#0284c7' }}>
              Risk: {activeScreening.risk_level} • ID: #{activeScreening.id.slice(0, 8)}
            </div>
          </div>
          <span className="badge badge-info">Screening Attached</span>
        </div>
      )}

      {/* Search Input */}
      <div style={{ position: 'relative', maxWidth: 400, marginBottom: 24 }}>
        <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: 12 }} />
        <input
          type="text"
          className="form-input"
          placeholder="Search by doctor name, specialty, or clinic..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ paddingLeft: 36 }}
        />
      </div>

      {/* Doctors Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        {filteredDoctors.map(doctor => {
          const fee = doctor.consultation_fee || 500;
          return (
            <div
              key={doctor.clerk_user_id}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                      {doctor.display_name}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600, marginTop: 2 }}>
                      {doctor.specialization}
                    </div>
                  </div>
                  <span className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={12} /> Verified
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.82rem', color: '#64748b', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Award size={14} color="#64748b" />
                    <span>{doctor.qualification} • BMDC: {doctor.registration_reference}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Building size={14} color="#64748b" />
                    <span>{doctor.workplace}</span>
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Consultation Fee:</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                      ৳{fee} <span style={{ fontSize: '0.75rem', color: '#64748b' }}>BDT</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.72rem', color: '#047857' }}>
                    <div>Doctor Share: ৳{(fee * 0.8).toFixed(2)}</div>
                    <div style={{ color: '#64748b' }}>SSLCommerz Sandbox</div>
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  onClick={() => setSelectedDoctorForBooking(doctor)}
                  style={{ width: '100%' }}
                >
                  <CreditCard size={16} />
                  <span>Book Consultation & Pay ৳{fee}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* SSLCommerz Booking Modal */}
      <SSLCommerzModal
        isOpen={Boolean(selectedDoctorForBooking)}
        onClose={() => setSelectedDoctorForBooking(null)}
        doctor={selectedDoctorForBooking}
        screening={activeScreening}
        currentPatient={currentPatient}
        onSuccess={(createdCase) => {
          setSelectedDoctorForBooking(null);
          if (onBookingComplete) onBookingComplete(createdCase);
        }}
      />
    </div>
  );
}
