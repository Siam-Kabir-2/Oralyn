import React from 'react';

export default function StatCard({ label, value, icon: Icon, color = '#0284c7', bg = '#e0f2fe' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
      <div className="stat-icon" style={{ backgroundColor: bg, color }}>
        <Icon size={24} />
      </div>
    </div>
  );
}
