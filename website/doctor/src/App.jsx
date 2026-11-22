import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import LoginPage from './components/LoginPage';
import CasesPage from './pages/CasesPage';
import EarningsPage from './pages/EarningsPage';
import { fetchDoctorCases, fetchDoctorEarnings, fetchLabCatalog, logoutDoctor } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('cases');
  const [currentDoctor, setCurrentDoctor] = useState(() => {
    try {
      const saved = localStorage.getItem('oralyn_doctor_user');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (parsed && (parsed.clerk_user_id === 'user_doc_siam_001' || (parsed.display_name || '').toLowerCase().includes('siam'))) {
        parsed.clerk_user_id = 'user_3M5Rxr9r4LZK6rIMnnZ8AelJ7EN';
        parsed.display_name = 'Md. Siam kabir';
        parsed.registration_reference = '2207106';
        localStorage.setItem('oralyn_doctor_user', JSON.stringify(parsed));
      }
      return parsed;
    } catch (_) {
      return null;
    }
  });
  const [cases, setCases] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Load catalog
  useEffect(() => {
    fetchLabCatalog()
      .then(catData => setCatalog(catData.catalog || []))
      .catch(err => console.warn('Catalog load note:', err.message));
  }, []);

  // Fetch Cases & Earnings whenever currentDoctor changes
  const loadDoctorData = async (docId) => {
    if (!docId) return;
    try {
      const [caseData, earnData] = await Promise.all([
        fetchDoctorCases(docId),
        fetchDoctorEarnings(docId)
      ]);
      setCases(caseData.cases || []);
      setEarnings(earnData);
    } catch (err) {
      console.warn('Failed to load doctor specific data:', err);
    }
  };

  useEffect(() => {
    if (currentDoctor?.clerk_user_id) {
      loadDoctorData(currentDoctor.clerk_user_id);
    }
  }, [currentDoctor]);

  const handleLoginSuccess = (doctor) => {
    setCurrentDoctor(doctor);
    try {
      localStorage.setItem('oralyn_doctor_user', JSON.stringify(doctor));
    } catch (_) {}
    if (doctor?.clerk_user_id) {
      loadDoctorData(doctor.clerk_user_id);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutDoctor();
    } catch (_) {}
    localStorage.removeItem('oralyn_doctor_user');
    setCurrentDoctor(null);
    setCases([]);
    setEarnings(null);
    setActiveTab('cases');
  };

  const handleRefresh = () => {
    if (currentDoctor?.clerk_user_id) {
      loadDoctorData(currentDoctor.clerk_user_id);
    }
  };

  // If unauthenticated, show clean Login page
  if (!currentDoctor) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentDoctor={currentDoctor}
        onLogout={handleLogout}
        earnings={earnings}
      />

      <main>
        {activeTab === 'cases' ? (
          <CasesPage
            cases={cases}
            currentDoctor={currentDoctor}
            catalog={catalog}
            onRefresh={handleRefresh}
          />
        ) : (
          <EarningsPage
            earnings={earnings}
            currentDoctor={currentDoctor}
            onRefresh={handleRefresh}
          />
        )}
      </main>
    </div>
  );
}
