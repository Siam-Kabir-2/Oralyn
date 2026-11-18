import React, { useState, useEffect } from 'react';
import { BookOpen, Clock, Tag, FileText, Check } from 'lucide-react';
import { fetchCatalog } from '../api';

export default function CatalogPage() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCatalog()
      .then(data => setCatalog(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page-body">
      <div className="page-header">
        <h1 className="page-title">
          <BookOpen size={24} color="var(--primary)" />
          Diagnostic Tests Directory & Schedule
        </h1>
        <p className="page-description">
          Standardized pathology and cytology diagnostic investigations available for referring oral physicians. 25% clinician honorarium / 75% platform laboratory split.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
        {catalog.map((test) => (
          <div key={test.test_code} className="content-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <span className="badge badge-in_analysis" style={{ fontSize: '0.72rem' }}>
                  <Tag size={12} />
                  {test.category}
                </span>
                <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-light)' }}>
                  {test.test_code}
                </span>
              </div>

              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>
                {test.test_name}
              </h3>

              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 16 }}>
                {test.description}
              </p>
            </div>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <Clock size={14} />
                <span>Turnaround: <strong>{test.turnaround_hours}h</strong></span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  BDT {test.standard_fee}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
