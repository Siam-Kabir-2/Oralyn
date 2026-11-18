import React from 'react';
import { FlaskConical, BookOpen, FileCheck, Layers, ExternalLink } from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab }) {
  const navItems = [
    { id: 'queue', label: 'Testing Orders Queue', icon: FlaskConical },
    { id: 'catalog', label: 'Test Catalog', icon: BookOpen },
    { id: 'completed', label: 'Completed Reports', icon: FileCheck }
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand-icon">
          <Layers size={20} />
        </div>
        <div>
          <div className="sidebar-brand-title">Oralyn Lab</div>
          <div className="sidebar-brand-subtitle">Clinical Pathology Hub</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        <div style={{ marginBottom: 4, fontWeight: 600, color: 'var(--text-main)' }}>Oralyn Diagnostic Net</div>
        <div>Split: 25% Doc / 75% Lab Platform</div>
        <div style={{ marginTop: 8 }}>
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noreferrer"
            style={{ color: 'var(--primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            Admin Panel <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </aside>
  );
}
