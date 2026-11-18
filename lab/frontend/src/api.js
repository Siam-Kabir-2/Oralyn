const API_BASE = '/api';

export const fetchOrders = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.append('status', params.status);
  if (params.search) query.append('search', params.search);

  const res = await fetch(`${API_BASE}/orders?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  const json = await res.json();
  return json.data || [];
};

export const fetchOrderById = async (id) => {
  const res = await fetch(`${API_BASE}/orders/${id}`);
  if (!res.ok) throw new Error('Failed to fetch order details');
  const json = await res.json();
  return json.data;
};

export const fetchCatalog = async () => {
  const res = await fetch(`${API_BASE}/catalog`);
  if (!res.ok) throw new Error('Failed to fetch test catalog');
  const json = await res.json();
  return json.data || [];
};

export const fetchStats = async () => {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error('Failed to fetch statistics');
  const json = await res.json();
  return json.data || {};
};

export const startAnalysis = async (id, technicianName) => {
  const res = await fetch(`${API_BASE}/orders/${id}/start`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ technician_name: technicianName })
  });
  if (!res.ok) throw new Error('Failed to start analysis');
  return res.json();
};

export const submitReport = async (id, reportPayload) => {
  const res = await fetch(`${API_BASE}/orders/${id}/report`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reportPayload)
  });
  if (!res.ok) throw new Error('Failed to submit report');
  return res.json();
};
