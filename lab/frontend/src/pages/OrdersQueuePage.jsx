import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Clock,
  CheckCircle,
  Play,
  FileEdit,
  Eye,
  Search,
  Filter,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { fetchOrders, fetchStats, startAnalysis } from '../api';
import ReportModal from '../components/ReportModal';
import OrderDetailsModal from '../components/OrderDetailsModal';

export default function OrdersQueuePage() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ total: 0, received: 0, in_analysis: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [activeOrderForReport, setActiveOrderForReport] = useState(null);
  const [activeOrderForDetails, setActiveOrderForDetails] = useState(null);
  const [startingId, setStartingId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersData, statsData] = await Promise.all([
        fetchOrders({ status: filter, search }),
        fetchStats()
      ]);
      setOrders(ordersData);
      setStats(statsData);
    } catch (err) {
      console.error('Error loading lab queue:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filter, search]);

  const handleStartAnalysis = async (orderId) => {
    setStartingId(orderId);
    try {
      await startAnalysis(orderId, 'Dr. H. Rahman, M.D. (Oral Pathologist)');
      await loadData();
    } catch (err) {
      alert('Error initiating analysis: ' + err.message);
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="page-body">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">
            <FlaskConical size={24} color="var(--primary)" />
            Pathology Testing Queue
          </h1>
          <p className="page-description">
            Specimens received following patient fee confirmation via SSLCommerz. Pathologists review, analyze, and sign histological reports.
          </p>
        </div>
        <button className="btn btn-outline" onClick={loadData} title="Refresh Queue">
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="metrics-grid">
        <div className="metric-card">
          <span className="metric-label">Ready for Analysis</span>
          <span className="metric-value" style={{ color: '#d97706' }}>{stats.received || 0}</span>
          <span className="metric-sub">Specimens verified & queued</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">In Active Analysis</span>
          <span className="metric-value" style={{ color: 'var(--info)' }}>{stats.in_analysis || 0}</span>
          <span className="metric-sub">Under microscopic review</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Completed Reports</span>
          <span className="metric-value" style={{ color: 'var(--success)' }}>{stats.completed || 0}</span>
          <span className="metric-sub">Reports signed & sent to doctor</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Total Lab Revenue</span>
          <span className="metric-value" style={{ color: 'var(--text-main)' }}>
            BDT {(stats.totalRevenue || 0).toLocaleString()}
          </span>
          <span className="metric-sub">75% Platform / 25% Doctor share</span>
        </div>
      </div>

      {/* Queue Content Card */}
      <div className="content-card">
        <div className="card-header-bar">
          <div className="filter-tabs">
            <button
              className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All Orders ({stats.total || 0})
            </button>
            <button
              className={`filter-tab ${filter === 'received_by_lab' ? 'active' : ''}`}
              onClick={() => setFilter('received_by_lab')}
            >
              Received ({stats.received || 0})
            </button>
            <button
              className={`filter-tab ${filter === 'in_analysis' ? 'active' : ''}`}
              onClick={() => setFilter('in_analysis')}
            >
              In Analysis ({stats.in_analysis || 0})
            </button>
            <button
              className={`filter-tab ${filter === 'completed' ? 'active' : ''}`}
              onClick={() => setFilter('completed')}
            >
              Completed ({stats.completed || 0})
            </button>
          </div>

          <div className="search-input-wrap">
            <Search className="search-icon" size={16} />
            <input
              type="text"
              placeholder="Search by patient, order ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Orders Table */}
        <div style={{ overflowX: 'auto' }}>
          <table className="clinical-table">
            <thead>
              <tr>
                <th>Order ID & Date</th>
                <th>Patient Details</th>
                <th>Referring Doctor</th>
                <th>Requested Tests</th>
                <th>Fee & Split</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    Loading lab orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                    No lab orders found in this view.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const testsText = Array.isArray(order.tests_requested)
                    ? order.tests_requested.map(t => typeof t === 'string' ? t : t.test_name).join(', ')
                    : 'Oral Pathology Test';

                  return (
                    <tr key={order.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                          #{order.id.slice(0, 14)}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2 }}>
                          {new Date(order.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{order.patient_name || 'Patient'}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{order.patient_id}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{order.doctor_name || 'Assigned Clinician'}</div>
                        <div style={{ fontSize: '0.72rem', color: order.doctor_commission_waived ? '#ef4444' : 'var(--text-muted)' }}>
                          {order.doctor_commission_waived ? 'Commission Waived (0%)' : 'Commission (25%)'}
                        </div>
                      </td>
                      <td style={{ maxWidth: 220 }}>
                        <div style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {testsText}
                        </div>
                        {order.clinical_notes && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {order.clinical_notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>BDT {order.total_lab_fee}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Lab: BDT {order.platform_share}
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-${order.order_status}`}>
                          {order.order_status === 'received_by_lab' && 'Received'}
                          {order.order_status === 'in_analysis' && 'In Analysis'}
                          {order.order_status === 'completed' && 'Completed'}
                          {order.order_status === 'awaiting_payment' && 'Awaiting Payment'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          {order.order_status === 'received_by_lab' && (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleStartAnalysis(order.id)}
                              disabled={startingId === order.id}
                            >
                              <Play size={13} />
                              {startingId === order.id ? 'Starting...' : 'Start Analysis'}
                            </button>
                          )}

                          {order.order_status === 'in_analysis' && (
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ background: '#0284c7' }}
                              onClick={() => setActiveOrderForReport(order)}
                            >
                              <FileEdit size={13} />
                              Enter Report
                            </button>
                          )}

                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => setActiveOrderForDetails(order)}
                            title="View Full Case"
                          >
                            <Eye size={13} />
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Modal */}
      {activeOrderForReport && (
        <ReportModal
          order={activeOrderForReport}
          onClose={() => setActiveOrderForReport(null)}
          onSuccess={() => {
            setActiveOrderForReport(null);
            loadData();
          }}
        />
      )}

      {/* Details Modal */}
      {activeOrderForDetails && (
        <OrderDetailsModal
          order={activeOrderForDetails}
          onClose={() => setActiveOrderForDetails(null)}
        />
      )}
    </div>
  );
}
