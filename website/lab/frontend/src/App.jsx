import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import OrdersQueuePage from './pages/OrdersQueuePage';
import CatalogPage from './pages/CatalogPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('queue');

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="main-content">
        <Navbar activeTab={activeTab} />
        {activeTab === 'queue' && <OrdersQueuePage />}
        {activeTab === 'catalog' && <CatalogPage />}
        {activeTab === 'completed' && <OrdersQueuePage defaultFilter="completed" />}
      </main>
    </div>
  );
}
