import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import DoctorsPage from './pages/DoctorsPage';
import PatientsPage from './pages/PatientsPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const titles = {
    dashboard: 'Clinical Overview & Insights',
    doctors: 'Doctor Verification & Access Controls',
    patients: 'Patient Directory & Safety Oversight',
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <div className="main-content">
        <Navbar title={titles[activeTab] || 'Admin Portal'} />
        <main className="page-body">
          {activeTab === 'dashboard' && <Dashboard onNavigate={setActiveTab} />}
          {activeTab === 'doctors' && <DoctorsPage />}
          {activeTab === 'patients' && <PatientsPage />}
        </main>
      </div>
    </div>
  );
}
