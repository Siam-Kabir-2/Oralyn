import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  Percent,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import StatCard from '../components/StatCard';

export default function FinancialPage() {
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadFinancialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, txData] = await Promise.all([
        api.getFinancialStats(),
        api.getFinancialTransactions({ type: typeFilter, search: searchQuery }),
      ]);
      setStats(statsData);
      setTransactions(txData.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load financial records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinancialData();
  }, [typeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadFinancialData();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            Financial Ledger & Revenue Splits
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b' }}>
            Audited transaction ledger for doctor consultations (80/20) and pathology lab orders (25/75 split) via SSLCommerz.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={loadFinancialData}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* KPI Stats Cards */}
      <div className="stats-grid" style={{ marginBottom: '28px' }}>
        <StatCard
          label="Total Gross Volume"
          value={`৳${(stats?.total_gross_revenue || 0).toLocaleString()} BDT`}
          icon={TrendingUp}
          color="#0284c7"
          bg="#e0f2fe"
        />
        <StatCard
          label="Platform Net Earnings"
          value={`৳${(stats?.total_platform_earnings || 0).toLocaleString()} BDT`}
          icon={ShieldCheck}
          color="#10b981"
          bg="#d1fae5"
        />
        <StatCard
          label="Doctor Payouts (80% / 25%)"
          value={`৳${(stats?.total_doctor_payouts || 0).toLocaleString()} BDT`}
          icon={CreditCard}
          color="#0f172a"
          bg="#f1f5f9"
        />
        <StatCard
          label="Waived Doctor Commissions"
          value={`${stats?.waived_commission_orders_count || 0} order(s)`}
          icon={Percent}
          color="#f59e0b"
          bg="#fef3c7"
        />
      </div>

      {/* Transactions Table Card */}
      <div className="card-table">
        <div className="table-header-bar">
          <div>
            <h2 className="table-title">Transaction Records ({transactions.length})</h2>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              Every payment is verified via SSLCommerz Developer Sandbox and credited according to platform split rules.
            </p>
          </div>

          <div className="table-actions">
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Search transaction ID, patient, doctor..."
                className="search-input"
                style={{ width: '280px' }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                <Search size={14} />
              </button>
            </form>

            <select
              className="filter-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Transactions</option>
              <option value="consultation_fee">Doctor Consultations (80/20)</option>
              <option value="lab_fee">Pathology Lab Orders (25/75)</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ padding: '16px 24px', background: '#fee2e2', color: '#991b1b', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: '#64748b' }}>
            <RefreshCw size={22} className="spin" style={{ marginBottom: '8px' }} />
            <div>Loading financial records...</div>
          </div>
        ) : transactions.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: '#64748b' }}>
            <CreditCard size={32} style={{ marginBottom: '8px', opacity: 0.4 }} />
            <div>No financial transactions found.</div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Transaction ID & Date</th>
                <th>Type & Service</th>
                <th>Parties (Patient & Doctor)</th>
                <th>Total Fee</th>
                <th>Doctor Share</th>
                <th>Platform Share</th>
                <th>Commission Status</th>
                <th style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id || tx.gateway_tran_id}>
                  <td>
                    <div style={{ fontWeight: 600, fontFamily: 'monospace', color: '#0f172a' }}>
                      {tx.gateway_tran_id}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {new Date(tx.paid_at || tx.created_at).toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>
                      {tx.transaction_type === 'consultation_fee' ? 'Doctor Consultation' : 'Pathology Lab Test'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.description}
                    </div>
                  </td>
                  <td>
                    <div><strong>Patient:</strong> {tx.patient_name || 'Oralyn Patient'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      <strong>Doctor:</strong> {tx.doctor_name || 'Dr. Assigned'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>
                      ৳{tx.total_amount?.toFixed(2)}
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '4px' }}>BDT</span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: tx.is_doctor_commission_waived ? '#94a3b8' : '#059669' }}>
                      ৳{tx.doctor_share?.toFixed(2)}
                    </span>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.transaction_type === 'consultation_fee'
                        ? '80% fee'
                        : tx.is_doctor_commission_waived
                        ? 'Waived (0%)'
                        : '25% commission'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#0284c7' }}>
                      ৳{tx.platform_share?.toFixed(2)}
                    </span>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {tx.transaction_type === 'consultation_fee' ? '20% platform' : '75% platform'}
                    </div>
                  </td>
                  <td>
                    {tx.is_doctor_commission_waived ? (
                      <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#b45309' }}>
                        Doctor Waived 25%
                      </span>
                    ) : (
                      <span className="badge badge-verified" style={{ background: '#d1fae5', color: '#047857' }}>
                        Standard Split
                      </span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="badge badge-active" style={{ background: '#e0f2fe', color: '#0369a1' }}>
                      <CheckCircle2 size={11} /> {tx.payment_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}