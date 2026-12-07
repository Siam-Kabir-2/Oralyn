import test from 'node:test';
import assert from 'node:assert/strict';
import { authPath, doctorCasePath, patientScreeningPath, readRoute } from '../src/routes.js';

const route = (path) => readRoute(new URL(path, 'https://oralyn.example.test'));
const id = '6e37f5e4-8ee7-4221-be74-f932428d9f92';

test('old workspace links and payment returns resolve to the corresponding page', () => {
  assert.equal(route('/doctor').redirect, '/doctor/cases');
  assert.equal(route('/doctor#earnings').redirect, '/doctor/earnings');
  assert.equal(route('/admin').redirect, '/admin/overview');
  assert.equal(route('/admin#labs').redirect, '/admin/labs');
  assert.equal(route('/patient?checkout=receipt').redirect, '/patient/screenings?checkout=receipt');
  assert.deepEqual(route('/care-teams'), { page: 'care-teams' });
});

test('case links preserve their role, case ID, and action on reload', () => {
  assert.deepEqual(route(doctorCasePath(id, 'lab-orders')), {
    page: 'portal', role: 'doctor', section: 'cases', id, tab: 'lab-orders',
  });
  assert.deepEqual(route(patientScreeningPath(id)), {
    page: 'portal', role: 'patient', section: 'screenings', id,
  });
  assert.deepEqual(route(`/patient/screenings/${id}/prescriptions`), { page: 'missing' });
  assert.deepEqual(route(`/doctor/cases/${id}/unknown`), { page: 'missing' });
});

test('sign-in and sign-up resume the intended Oralyn workspace without open redirects', () => {
  const next = '/patient/screenings?checkout=receipt';
  assert.deepEqual(route(authPath('sign-in', next)), { page: 'auth', mode: 'sign-in', next });
  assert.deepEqual(route(authPath('sign-up', '/doctor/apply')), {
    page: 'auth', mode: 'sign-up', next: '/doctor/apply',
  });
  assert.deepEqual(route('/doctor/apply'), { page: 'portal', role: 'doctor', section: 'apply' });
  for (const malicious of ['//example.org', 'https://example.org', '/\\example.org', '/sign-in?next=/admin']) {
    assert.equal(route(authPath('sign-in', malicious)).next, '/workspace');
  }
});
