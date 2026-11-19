import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import CasesPage from './pages/CasesPage';
import EarningsPage from './pages/EarningsPage';
import { fetchDoctors, fetchDoctorCases, fetchDoctorEarnings, fetchLabCatalog } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('cases');
  const [doctors, setDoctors] = useState([]);
  const [currentDoctor, setCurrentDoctor] = useState(null);
  const [cases, setCases] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 1. Initial Load of Doctors & Catalog
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const [docData, catData] = await Promise.all([
          fetchDoctors(),
          fetchLabCatalog()
        ]);

        const verifiedDocs = (docData.doctors || []).filter(d => d.available);
        setDoctors(verifiedDocs);
        setCatalog(catData.catalog || []);

        // Pick saved doctor or first doctor
        const savedDocId = localStorage.getItem('oralyn_active_doctor_id');
        const defaultDoc = verifiedDocs.find(d => d.clerk_user_id === savedDocId) || verifiedDocs[0];

        if (defaultDoc) {
          setCurrentDoctor(defaultDoc);
          localStorage.setItem('oralyn_active_doctor_id', defaultDoc.clerk_user_id);
        }
      } catch (err) {
        console.error('Initialization error:', err);
        setError(err.message || 'Failed to connect to Oralyn Portal Services');
      } finally {
        setLoading(false);
      }
    }

    init();
  }, []);

  // 2. Fetch Cases & Earnings whenever currentDoctor changes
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

  const handleSelectDoctor = (doctor) => {
    setCurrentDoctor(doctor);
    localStorage.setItem('oralyn_active_doctor_id', doctor.clerk_user_id);
  };

  const handleRefresh = () => {
    if (currentDoctor?.clerk_user_id) {
      loadDoctorData(currentDoctor.clerk_user_id);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#f8fafc', color: '#64748b' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 44, height: 44, border: '3px solid #e2e8f0', borderTopColor: '#0284c7', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
          <div style={{ fontWeight: 600 }}>Loading Oralyn Doctor Workspace...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentDoctor={currentDoctor}
        doctors={doctors}
        onSelectDoctor={handleSelectDoctor}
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
