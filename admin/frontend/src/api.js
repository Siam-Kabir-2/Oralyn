const BASE_URL = '/api';

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const errorMsg = (typeof data === 'object' && data.error) || response.statusText;
    throw new Error(errorMsg);
  }

  return data;
}

export const api = {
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
