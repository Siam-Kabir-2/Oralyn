const BASE_URL = 'http://localhost:5000/api/portal';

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
  const res = await fetch(`${BASE_URL}/screening`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('Screening analysis failed');
  return res.json();
}

export async function bookConsultation(payload) {
  const res = await fetch(`${BASE_URL}/consultations/book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('Failed to initiate consultation booking');
  return res.json();
}

export async function confirmConsultation(payload) {
  const res = await fetch(`${BASE_URL}/consultations/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('Failed to confirm consultation payment');
  return res.json();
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
  if (!res.ok) throw new Error('Failed to confirm lab fee payment');
  return res.json();
}

export async function fetchLabCatalog() {
  const res = await fetch(`${BASE_URL}/lab-catalog`);
  if (!res.ok) throw new Error('Failed to fetch lab catalog');
  return res.json();
}

export function getPrescriptionPdfUrl(screeningId) {
  return `${BASE_URL}/screenings/${screeningId}/prescription.pdf`;
}
