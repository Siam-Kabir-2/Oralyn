import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import ScreeningPage from './pages/ScreeningPage';
import DoctorsDirectoryPage from './pages/DoctorsDirectoryPage';
import ConsultationsPage from './pages/ConsultationsPage';
import { fetchDoctors, fetchPatients, fetchPatientCases } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('screening');
  const [patients, setPatients] = useState([]);
  const [currentPatient, setCurrentPatient] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [cases, setCases] = useState([]);
  const [activeScreening, setActiveScreening] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initial load
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const [patData, docData] = await Promise.all([
          fetchPatients(),
          fetchDoctors()
        ]);

        const patList = patData.patients || [];
        setPatients(patList);

        const savedPatId = localStorage.getItem('oralyn_active_patient_id');
        const defaultPat = patList.find(p => p.clerk_user_id === savedPatId) || patList[0] || {
          clerk_user_id: 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
          display_name: 'Masum Mollah',
          verified_email: 'router8381@gmail.com'
        };

        setCurrentPatient(defaultPat);
        localStorage.setItem('oralyn_active_patient_id', defaultPat.clerk_user_id);

        const docList = (docData.doctors || []).filter(d => d.available);
        setDoctors(docList);
      } catch (err) {
        console.error('Patient portal init error:', err);
      } finally {
        setLoading(false);
      }
    }

    init();
  }, []);

  const loadCases = async (patientId) => {
    if (!patientId) return;
    try {
      const data = await fetchPatientCases(patientId);
      setCases(data.cases || []);
    } catch (err) {
      console.warn('Failed to load patient cases:', err);
    }
  };

  useEffect(() => {
    if (currentPatient?.clerk_user_id) {
      loadCases(currentPatient.clerk_user_id);
    }
  }, [currentPatient]);

  const handleSelectPatient = (patient) => {
    setCurrentPatient(patient);
    localStorage.setItem('oralyn_active_patient_id', patient.clerk_user_id);
  };

  const handleConsultDoctorFromScreening = (screeningResult) => {
    setActiveScreening(screeningResult);
    setActiveTab('doctors');
  };

  const handleBookingComplete = (createdCase) => {
    if (currentPatient?.clerk_user_id) {
      loadCases(currentPatient.clerk_user_id);
    }
    setActiveTab('consultations');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#f8fafc', color: '#64748b' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 44, height: 44, border: '3px solid #e2e8f0', borderTopColor: '#0284c7', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
          <div style={{ fontWeight: 600 }}>Loading Oralyn Care Portal...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentPatient={currentPatient}
        patients={patients}
        onSelectPatient={handleSelectPatient}
        activeCasesCount={cases.filter(c => c.status !== 'resolved').length}
      />

      <main>
        {activeTab === 'screening' && (
          <ScreeningPage
            currentPatient={currentPatient}
            onConsultDoctor={handleConsultDoctorFromScreening}
          />
        )}

        {activeTab === 'doctors' && (
          <DoctorsDirectoryPage
            doctors={doctors}
            currentPatient={currentPatient}
            activeScreening={activeScreening}
            onBookingComplete={handleBookingComplete}
          />
        )}

        {activeTab === 'consultations' && (
          <ConsultationsPage
            cases={cases}
            currentPatient={currentPatient}
            onRefresh={() => currentPatient && loadCases(currentPatient.clerk_user_id)}
          />
        )}
      </main>
    </div>
  );
}
