import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import LoginPage from './components/LoginPage';
import ScreeningPage from './pages/ScreeningPage';
import DoctorsDirectoryPage from './pages/DoctorsDirectoryPage';
import ConsultationsPage from './pages/ConsultationsPage';
import { fetchDoctors, fetchPatientCases, logoutPatient } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('screening');
  const [currentPatient, setCurrentPatient] = useState(() => {
    try {
      const saved = localStorage.getItem('oralyn_patient_user');
      return saved ? JSON.parse(saved) : null;
    } catch (_) {
      return null;
    }
  });
  const [doctors, setDoctors] = useState([]);
  const [cases, setCases] = useState([]);
  const [activeScreening, setActiveScreening] = useState(null);
  const [loading, setLoading] = useState(false);

  // Load doctors and cases when patient is authenticated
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
    async function loadData() {
      try {
        const docData = await fetchDoctors();
        const docList = (docData.doctors || []).filter(d => d.available);
        setDoctors(docList);
      } catch (err) {
        console.warn('Failed to load doctors list:', err);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (currentPatient?.clerk_user_id) {
      loadCases(currentPatient.clerk_user_id);
    }
  }, [currentPatient]);

  const handleLoginSuccess = (patient) => {
    setCurrentPatient(patient);
    try {
      localStorage.setItem('oralyn_patient_user', JSON.stringify(patient));
    } catch (_) {}
    if (patient?.clerk_user_id) {
      loadCases(patient.clerk_user_id);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutPatient();
    } catch (_) {}
    localStorage.removeItem('oralyn_patient_user');
    setCurrentPatient(null);
    setCases([]);
    setActiveScreening(null);
    setActiveTab('screening');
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

  // If not authenticated, display clean Login / Register screen
  if (!currentPatient) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentPatient={currentPatient}
        onLogout={handleLogout}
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
