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
  const [isVerifying, setIsVerifying] = useState(() => Boolean(getAdminToken()));
  const [sessionError, setSessionError] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    const handleExpired = (e) => {
      setToken(null);
      setExpiresAt(null);
      setIsVerifying(false);
      setSessionError(e.detail?.reason || 'Your 15-minute Super Admin session has expired.');
    };
    window.addEventListener('oralyn_admin_session_expired', handleExpired);
    return () => window.removeEventListener('oralyn_admin_session_expired', handleExpired);
  }, []);

  useEffect(() => {
    const initialToken = getAdminToken();
    if (!initialToken) {
      setIsVerifying(false);
      return;
    }

    let isMounted = true;
    api.checkSession()
      .then((res) => {
        if (!isMounted) return;
        if (!res || !res.valid) {
          clearAdminSession();
          setToken(null);
          setExpiresAt(null);
          setSessionError('Session expired. Please enter the current code from your authenticator app.');
        } else if (res.expires_at_timestamp) {
          setExpiresAt(res.expires_at_timestamp);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        clearAdminSession();
        setToken(null);
        setExpiresAt(null);
        setSessionError('Session expired. Please enter the current code from your authenticator app.');
      })
      .finally(() => {
        if (isMounted) setIsVerifying(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLoginSuccess = (res) => {
    setToken(res.token);
    setExpiresAt(res.expires_at_timestamp);
    setIsVerifying(false);
    setSessionError(null);
  };

  const handleLogout = async (reason) => {
    await api.logout();
    clearAdminSession();
    setToken(null);
    setExpiresAt(null);
    setIsVerifying(false);
    if (reason) {
      setSessionError(reason);
    }
  };

  if (isVerifying) {
    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
          color: '#64748b',
          fontSize: '14px',
        }}
      >
        <span>Verifying Super Admin session...</span>
      </div>
    );
  }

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
