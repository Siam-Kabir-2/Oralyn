const BASE_URL = 'http://localhost:5000/api/portal';

export async function loginPatient(credentials) {
  const res = await fetch(`${BASE_URL}/auth/patient/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to authenticate patient');
  return data;
}

export async function registerPatient(patientData) {
  const res = await fetch(`${BASE_URL}/auth/patient/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patientData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to register patient');
  return data;
}

export async function logoutPatient() {
  const res = await fetch(`${BASE_URL}/auth/patient/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  return res.json().catch(() => ({ success: true }));
}

export async function fetchDiseasesCatalog() {
  const res = await fetch(`${BASE_URL}/screening/diseases`);
  if (!res.ok) throw new Error('Failed to fetch disease catalog');
  return res.json();
}

export async function fetchDoctors() {
  const res = await fetch(`${BASE_URL}/doctors`);
  if (!res.ok) throw new Error('Failed to fetch doctors');
  return res.json();
}

export async function fetchPatients() {
  const res = await fetch(`${BASE_URL}/patients`);
  if (!res.ok) throw new Error('Failed to fetch patients');
  return res.json();
}

export async function runAiScreening(payload) {
  const res = await fetch(`${BASE_URL}/screening/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Screening analysis failed');
  return data;
}

export async function bookConsultation(payload) {
  const res = await fetch(`${BASE_URL}/consultations/book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to initiate consultation booking');
  return data;
}

export async function confirmConsultation(payload) {
  const res = await fetch(`${BASE_URL}/consultations/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to confirm consultation payment');
  return data;
}

export async function fetchPatientCases(patientId) {
  const res = await fetch(`${BASE_URL}/patient/${patientId}/cases`);
  if (!res.ok) throw new Error('Failed to fetch patient cases');
  return res.json();
}

export async function confirmLabPayment(payload) {
  const res = await fetch(`${BASE_URL}/lab-payment/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to confirm lab fee payment');
  return data;
}

export async function fetchLabCatalog() {
  const res = await fetch(`${BASE_URL}/lab-catalog`);
  if (!res.ok) throw new Error('Failed to fetch lab catalog');
  return res.json();
}

export function getPrescriptionPdfUrl(screeningId) {
  return `${BASE_URL}/screenings/${screeningId}/prescription.pdf`;
}
