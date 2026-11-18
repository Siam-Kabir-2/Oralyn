import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import DoctorsPage from './pages/DoctorsPage';
import PatientsPage from './pages/PatientsPage';
import FinancialPage from './pages/FinancialPage';
import LoginScreen from './components/LoginScreen';
import { getAdminToken, clearAdminSession, EXPIRES_KEY, api } from './api';

export default function App() {
  const [token, setToken] = useState(() => getAdminToken());
  const [expiresAt, setExpiresAt] = useState(() => {
    const raw = localStorage.getItem(EXPIRES_KEY);
    return raw ? parseInt(raw, 10) : null;
  });
  const [sessionError, setSessionError] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    const handleExpired = (e) => {
      setToken(null);
      setExpiresAt(null);
      setSessionError(e.detail?.reason || 'Your 15-minute Super Admin session has expired.');
    };
    window.addEventListener('oralyn_admin_session_expired', handleExpired);
    return () => window.removeEventListener('oralyn_admin_session_expired', handleExpired);
  }, []);

  const handleLoginSuccess = (res) => {
    setToken(res.token);
    setExpiresAt(res.expires_at_timestamp);
    setSessionError(null);
  };

  const handleLogout = async (reason) => {
    await api.logout();
    clearAdminSession();
    setToken(null);
    setExpiresAt(null);
    if (reason) {
      setSessionError(reason);
    }
  };

  if (!token) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} initialError={sessionError} />;
  }

  const titles = {
    dashboard: 'Clinical Overview & Insights',
    doctors: 'Doctor Verification & Access Controls',
    patients: 'Patient Directory & Safety Oversight',
    financial: 'Financial Ledger & Revenue Splits',
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <div className="main-content">
        <Navbar
          title={titles[activeTab] || 'Admin Portal'}
          onLogout={handleLogout}
          expiresAt={expiresAt}
        />
        <main className="page-body">
          {activeTab === 'dashboard' && <Dashboard onNavigate={setActiveTab} />}
          {activeTab === 'doctors' && <DoctorsPage />}
          {activeTab === 'patients' && <PatientsPage />}
          {activeTab === 'financial' && <FinancialPage />}
        </main>
      </div>
    </div>
  );
}
