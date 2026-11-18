const BASE_URL = '/api';

export const TOKEN_KEY = 'oralyn_admin_token';
export const EXPIRES_KEY = 'oralyn_admin_expires_at';

export function getAdminToken() {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiresAt = parseInt(localStorage.getItem(EXPIRES_KEY), 10);
  if (!token || !expiresAt || Date.now() >= expiresAt) {
    clearAdminSession();
    return null;
  }
  return token;
}

export function setAdminSession(token, expiresAtTimestamp) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EXPIRES_KEY, String(expiresAtTimestamp));
}

export function clearAdminSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
}

export function getRemainingSessionSeconds() {
  const expiresAt = parseInt(localStorage.getItem(EXPIRES_KEY), 10);
  if (!expiresAt) return 0;
  return Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
}

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const token = getAdminToken();
  if (token && !path.startsWith('/auth/login') && !path.startsWith('/auth/setup')) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      clearAdminSession();
      window.dispatchEvent(new CustomEvent('oralyn_admin_session_expired', {
        detail: { reason: (typeof data === 'object' && data.error) || 'Session expired (15m limit)' }
      }));
    }
    const errorMsg = (typeof data === 'object' && data.error) || response.statusText;
    throw new Error(errorMsg);
  }

  return data;
}

export const api = {
  // Super Admin 2FA Auth
  getAuthSetup: () => request('/auth/setup'),
  login: (code) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ code }),
  }),
  checkSession: () => request('/auth/session'),
  logout: () => {
    clearAdminSession();
    return request('/auth/logout', { method: 'POST' }).catch(() => {});
  },

  // Stats & Health
  getHealth: () => request('/health'),
  getStats: () => request('/stats'),

  // Doctors
  getDoctors: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request(`/doctors?${query.toString()}`);
  },
  getDoctor: (id) => request(`/doctors/${id}`),
  addDoctor: (payload) => request('/doctors', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateDoctor: (id, payload) => request(`/doctors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  verifyDoctor: (id) => request(`/doctors/${id}/verify`, { method: 'POST' }),
  rejectDoctor: (id, reason) => request(`/doctors/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  }),
  suspendDoctor: (id, { days, reason }) => request(`/doctors/${id}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ days, reason }),
  }),
  reinstateDoctor: (id) => request(`/doctors/${id}/reinstate`, { method: 'POST' }),
  deleteDoctor: (id) => request(`/doctors/${id}`, { method: 'DELETE' }),

  // Financial Ledger & Analytics
  getFinancialStats: () => request('/financial/stats'),
  getFinancialTransactions: (params = {}) => {
    const query = new URLSearchParams();
    if (params.type) query.set('type', params.type);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request(`/financial/transactions?${query.toString()}`);
  },
  getDoctorsDue: () => request('/financial/doctors-due'),
  getWithdrawals: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.doctor_id) query.set('doctor_id', params.doctor_id);
    return request(`/financial/withdrawals?${query.toString()}`);
  },
  resolveWithdrawal: (id, payload = {}) => request(`/financial/withdrawals/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  rejectWithdrawal: (id, payload = {}) => request(`/financial/withdrawals/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  directPayout: (payload) => request('/financial/direct-payout', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateDoctorPreferredPayoutMethod: (doctorId, payload) => request(`/financial/doctor/${doctorId}/preferred-payout-method`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  requestDoctorWithdrawal: (doctorId, payload) => request(`/financial/doctor/${doctorId}/withdraw`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getDoctorBalance: (doctorId) => request(`/financial/doctor/${doctorId}/balance`),
  getDoctorWithdrawals: (doctorId) => request(`/financial/doctor/${doctorId}/withdrawals`),

  // Payment (SSLCommerz Developer Sandbox)
  initiateConsultationPayment: (payload) => request('/payment/initiate-consultation', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  confirmConsultationPayment: (payload) => request('/payment/confirm-consultation', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  initiateLabPayment: (payload) => request('/payment/initiate-lab', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  confirmLabPayment: (payload) => request('/payment/confirm-lab', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),

  // Patients
  getPatients: (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    return request(`/patients?${query.toString()}`);
  },
  getPatient: (id) => request(`/patients/${id}`),
  updatePatient: (id, payload) => request(`/patients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deletePatient: (id) => request(`/patients/${id}`, { method: 'DELETE' }),
  banPatient: (id, reason) => request(`/patients/${id}/ban`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  }),
  unbanPatient: (id) => request(`/patients/${id}/unban`, { method: 'POST' }),
};
