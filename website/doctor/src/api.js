const BASE_URL = 'http://localhost:5000/api/portal';

export async function loginDoctor(credentials) {
  const res = await fetch(`${BASE_URL}/auth/doctor/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Doctor authentication failed');
  return data;
}

export async function logoutDoctor() {
  const res = await fetch(`${BASE_URL}/auth/doctor/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  return res.json().catch(() => ({ success: true }));
}

export async function fetchDoctors() {
  const res = await fetch(`${BASE_URL}/doctors`);
  if (!res.ok) throw new Error('Failed to fetch doctors');
  return res.json();
}

export async function fetchDoctorCases(doctorId) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/cases`);
  if (!res.ok) throw new Error('Failed to fetch doctor cases');
  return res.json();
}

export async function fetchDoctorEarnings(doctorId) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/earnings`);
  if (!res.ok) throw new Error('Failed to fetch doctor earnings');
  return res.json();
}

export async function saveCaseReview(doctorId, caseId, data) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/cases/${caseId}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('Failed to save review');
  return res.json();
}

export async function referCaseToLab(doctorId, caseId, payload) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/cases/${caseId}/lab-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to submit lab referral');
  }
  return res.json();
}

export async function fetchCaseLabReport(doctorId, caseId) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/cases/${caseId}/lab-report`);
  if (!res.ok) throw new Error('Failed to fetch lab report');
  return res.json();
}

export async function issueCasePrescription(doctorId, caseId, payload) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/cases/${caseId}/prescription`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to issue prescription');
  }
  return res.json();
}

export async function updateDoctorPayoutMethod(doctorId, data) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/payout-method`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('Failed to update payout method');
  return res.json();
}

export async function requestDoctorWithdrawal(doctorId, data) {
  const res = await fetch(`${BASE_URL}/doctor/${doctorId}/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to request withdrawal');
  }
  return res.json();
}

export async function fetchLabCatalog() {
  const res = await fetch(`${BASE_URL}/lab-catalog`);
  if (!res.ok) throw new Error('Failed to fetch lab catalog');
  return res.json();
}
