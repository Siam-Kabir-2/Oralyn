import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, createApi, parseApiOrigin } from '../src/api.js';

const origin = 'https://api.example.test';
const screeningId = '83bc26bf-8b07-4db3-846d-7273161a1e7a';
const directoryId = 'f01d6903-6cda-4401-bd6c-a6c45a14f0db';
const assignmentId = '2e99979f-48cf-4ec2-a137-1c7be4149a6c';

test('doctor application uses the current session and submits only professional details', async () => {
  const body = { display_name: 'Test Doctor', specialization: 'Dentistry', qualification: 'BDS',
    registration_reference: 'TEST-12', workplace: 'Test Clinic' };
  const api = createApi(origin, async () => 'account-token', async (url, options) => {
    assert.equal(url, `${origin}/doctor/applications`);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer account-token');
    assert.deepEqual(JSON.parse(options.body), body);
    return Response.json({ verification_state: 'pending' }, { status: 201 });
  });
  assert.deepEqual(await api.applyAsDoctor(body), { verification_state: 'pending' });
});

test('patient uploads stick to the existing multipart contract and consent uses the directory ID', async () => {
  let calls = 0;
  const api = createApi(origin, async () => `patient-token-${calls + 1}`, async (url, options) => {
    calls += 1;
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, `Bearer patient-token-${calls}`);
    assert.equal(options.credentials, 'omit');
    if (calls <= 2) {
      assert.equal(url, `${origin}/screenings`);
      assert.ok(options.body instanceof FormData);
      assert.equal(options.body.get('image').name, 'synthetic.png');
      assert.equal(options.body.get('idempotency_key'), 'same-key-for-this-upload');
      assert.equal(options.headers['Content-Type'], undefined);
      return Response.json({ id: screeningId });
    }
    assert.equal(url, `${origin}/screenings/${screeningId}/review-request`);
    assert.deepEqual(JSON.parse(options.body), {
      consent_to_share: true, preferred_doctor_directory_id: directoryId,
    });
    return Response.json({ assignment_id: assignmentId, status: 'assigned' });
  });
  const image = new File(['synthetic content'], 'synthetic.png', { type: 'image/png' });
  assert.equal((await api.saveScreening(image, 'same-key-for-this-upload')).id, screeningId);
  await api.saveScreening(image, 'same-key-for-this-upload');
  assert.equal((await api.requestReview(screeningId, directoryId)).assignment_id, assignmentId);
  assert.equal(calls, 3);
});

test('doctor review uses a versioned write and exposes conflicts to the form', async () => {
  const review = {
    expected_version: 1, submit: true, observations: 'Synthetic',
    recommendations: 'Synthetic', follow_up: 'Synthetic',
  };
  const api = createApi(origin, async () => 'doctor-token', async (url, options) => {
    assert.equal(url, `${origin}/doctor/cases/${assignmentId}/review`);
    assert.equal(options.method, 'PUT');
    assert.equal(options.headers.Authorization, 'Bearer doctor-token');
    assert.deepEqual(JSON.parse(options.body), review);
    return Response.json({}, { status: 409 });
  });
  await assert.rejects(api.saveReview(assignmentId, review), { name: 'Error', status: 409 });
});

test('large screening uploads use a signed PUT without the Clerk token', async () => {
  const file = new File([new Uint8Array(4_500_001)], 'synthetic.png', { type: 'image/png' });
  const url = 'https://storage.example.test/storage/v1/object/upload/sign/screening-upload-staging/fixture?token=fixture';
  const key = 'same-key-for-this-upload';
  const calls = [];
  const api = createApi(origin, async () => 'clerk-session', async (target, options) => {
    calls.push(target);
    if (target === url) {
      assert.equal(options.method, 'PUT');
      assert.equal(options.body, file);
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      return new Response(null);
    }
    assert.equal(options.headers.Authorization, 'Bearer clerk-session');
    if (target === `${origin}/screenings/uploads`) {
      assert.deepEqual(JSON.parse(options.body), { byte_size: file.size, idempotency_key: key });
      return Response.json({ upload_url: url, ticket: 'fixture-ticket' });
    }
    assert.deepEqual(JSON.parse(options.body), { ticket: 'fixture-ticket' });
    return Response.json({ id: screeningId });
  });
  assert.equal((await api.saveScreening(file, key)).id, screeningId);
  assert.deepEqual(calls, [`${origin}/screenings/uploads`, url, `${origin}/screenings/uploads/complete`]);
});

test('clinical records require a Clerk session and private images use a same-API request', async () => {
  const signedOut = createApi(origin, async () => null, () => assert.fail('Unexpected HTTP request'));
  await assert.rejects(signedOut.assignedCases(), (error) => error instanceof ApiError && error.status === 401);

  const api = createApi(origin, async () => 'doctor-token', async (url, options) => {
    assert.equal(url, `${origin}/screenings/${screeningId}/assets/original`);
    assert.equal(options.headers.Authorization, 'Bearer doctor-token');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    return new Response('synthetic image', { headers: { 'Content-Type': 'image/png' } });
  });
  const image = await api.screeningAsset(screeningId, 'original');
  assert.equal(image.type, 'image/png');
});

test('API configuration accepts HTTPS and local development origins', () => {
  assert.equal(parseApiOrigin('https://api.example.test/'), origin);
  assert.equal(parseApiOrigin('http://127.0.0.1:8000'), 'http://127.0.0.1:8000');
  for (const url of ['http://api.example.test', 'https://api.example.test/portal', 'https://user@api.example.test']) {
    assert.throws(() => parseApiOrigin(url));
  }
});

test('Admin fee changes send the current revision and handle an empty success response', async () => {
  const body = { expected_updated_at: '2026-11-28T10:00:00Z', amount_minor: 52050 };
  const api = createApi(origin, async () => 'admin-token', async (url, options) => {
    assert.equal(url, `${origin}/admin/doctors/${directoryId}/fee`);
    assert.equal(options.method, 'PUT');
    assert.equal(options.headers.Authorization, 'Bearer admin-token');
    assert.deepEqual(JSON.parse(options.body), body);
    return new Response(null, { status: 204 });
  });
  assert.equal(await api.adminFee(directoryId, body), undefined);
});

test('Lab PDFs are fetched through the same authenticated API as case records', async () => {
  const api = createApi(origin, async () => 'patient-token', async (url, options) => {
    assert.equal(url, `${origin}/documents/lab-report/${assignmentId}/pdf`);
    assert.equal(options.headers.Authorization, 'Bearer patient-token');
    assert.equal(options.redirect, 'error');
    return new Response('%PDF-synthetic', { headers: { 'Content-Type': 'application/pdf' } });
  });
  assert.equal((await api.carePdf(assignmentId, 'lab-report')).type, 'application/pdf');
});

test('doctor and lab writes publish to the same patient care record', async () => {
  const requestId = '664c54b9-1e48-431c-9c04-66f3a02a75c5';
  const order = { request_id: requestId, facility_id: directoryId, test_codes: ['qa_test'], clinical_notes: null };
  const report = { findings: 'Synthetic finding', summary: 'Synthetic report' };
  const prescription = { request_id: requestId, diagnosis: 'Synthetic fixture', medications: [], advice: null, follow_up: null };
  const steps = [
    ['doctor', 'POST', `/doctor/cases/${assignmentId}/lab-orders`, order],
    ['lab_staff', 'PUT', `/lab/orders/${requestId}/start`, undefined],
    ['lab_staff', 'PUT', `/lab/orders/${requestId}/report`, report],
    ['doctor', 'POST', `/doctor/cases/${assignmentId}/prescriptions`, prescription],
    ['patient', 'GET', `/screenings/${screeningId}/documents`, undefined],
  ];
  const documents = { orders: [{ id: requestId, status: 'reported' }], prescriptions: [{ id: assignmentId }] };
  function client(role) {
    return createApi(origin, async () => role, async (url, options) => {
      const [role, method, path, payload] = steps.shift();
      assert.equal(url, origin + path);
      assert.equal(options.method, method);
      assert.equal(options.headers.Authorization, `Bearer ${role}`);
      assert.deepEqual(options.body && JSON.parse(options.body), payload);
      if (method === 'PUT') return new Response(null, { status: 204 });
      return Response.json(method === 'GET' ? documents : { id: requestId });
    });
  }
  const doctor = client('doctor');
  const lab = client('lab_staff');
  const savedOrder = await doctor.createLabOrder(assignmentId, order);
  await lab.startLabOrder(savedOrder.id);
  await lab.submitLabReport(savedOrder.id, report);
  await doctor.issuePrescription(assignmentId, prescription);
  assert.deepEqual(await client('patient').caseDocuments(screeningId), documents);
  assert.equal(steps.length, 0);
});

test('sandbox checkout sends the quoted amount as a precondition and uses the Clerk session', async () => {
  const target = { kind: 'lab', target_id: assignmentId, expected_amount_minor: 120050 };
  const api = createApi(origin, async () => 'patient-token', async (url, options) => {
    assert.equal(url, `${origin}/payments/sandbox/checkout`);
    assert.equal(options.headers.Authorization, 'Bearer patient-token');
    assert.deepEqual(JSON.parse(options.body), target);
    return Response.json({ id: assignmentId, state: 'open', amount_minor: 120050 });
  });
  assert.equal((await api.startCheckout(target)).state, 'open');
});

test('case messages preserve the opaque cursor and send retry ID through the authenticated API', async () => {
  const message = { id: screeningId, created_at: '2026-11-28T08:32:00.123456+00:00', body: 'Synthetic note' };
  const payload = { client_message_id: directoryId, body: message.body };
  const signal = new AbortController().signal;
  const calls = [];
  const api = createApi(origin, async () => 'patient-token', async (url, options) => {
    const target = new URL(url);
    calls.push(target.pathname);
    assert.equal(target.origin, origin);
    assert.equal(options.headers.Authorization, 'Bearer patient-token');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.signal, signal);
    if (target.pathname === '/conversations') return Response.json({ items: [{ assignment_id: assignmentId }] });
    if (options.method === 'GET') {
      assert.deepEqual(Object.fromEntries(target.searchParams), {
        limit: '50', before_at: message.created_at, before_id: message.id,
      });
      return Response.json({ items: [message] });
    }
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), payload);
    return Response.json(message);
  });
  assert.deepEqual(await api.conversations(signal), [{ assignment_id: assignmentId }]);
  assert.deepEqual(await api.caseMessages(assignmentId, { before: message, limit: 50, signal }), [message]);
  assert.deepEqual(await api.sendCaseMessage(assignmentId, payload, signal), message);
  const threadPath = `/cases/${assignmentId}/messages`;
  assert.deepEqual(calls, ['/conversations', threadPath, threadPath]);
});

test('Admin finance sends the selected view, filter, page and authenticator proof', async () => {
  const signal = new AbortController().signal;
  const api = createApi(origin, async () => 'admin-token', async (url, options) => {
    assert.equal(url, `${origin}/payments/sandbox/admin/finance/ledger?filter=held&offset=25`);
    assert.equal(options.headers['X-Oralyn-Admin-Proof'], 'fixture-proof');
    assert.equal(options.signal, signal);
    return Response.json({ items: [], has_more: false });
  }, { adminProof: 'fixture-proof' });

  assert.deepEqual(await api.sandboxFinancePage('ledger', 'held', 25, signal), { items: [], has_more: false });
});
