const assert = require('assert');
const http = require('http');
const app = require('../src/server');
const { generateTOTP } = require('../src/auth');

async function runIntegrationChecks() {
  console.log('[Integration] Spinning up test server on ephemeral port...');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`[Integration] Test server listening on ${baseUrl}`);

  try {
    // 1. Test /api/health (public)
    console.log('[Integration] Testing GET /api/health...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    console.log(`[Integration] /api/health status: ${healthRes.status}`);
    const healthData = await healthRes.json();
    assert([200, 503].includes(healthRes.status), 'Health should respond with 200 (healthy) or 503 (degraded)');

    // 2. Test /api/auth/setup
    console.log('[Integration] Testing GET /api/auth/setup...');
    const setupRes = await fetch(`${baseUrl}/api/auth/setup`);
    assert.strictEqual(setupRes.status, 200, 'Setup should return 200');
    const setupData = await setupRes.json();
    assert(setupData.secret && typeof setupData.secret === 'string', 'Should return TOTP secret');
    assert(setupData.qr_code && setupData.qr_code.startsWith('data:image/png'), 'Should return QR code data URL');
    assert.strictEqual(setupData.session_duration_minutes, 15, 'Session duration must be exactly 15 minutes');
    console.log(`[Integration] TOTP Secret: ${setupData.secret} (${setupData.formatted_secret})`);

    // 3. Unauthenticated requests to protected routes must be blocked with 401
    console.log('[Integration] Testing unauthenticated access protection (expect 401)...');
    const unauthStats = await fetch(`${baseUrl}/api/stats`);
    assert.strictEqual(unauthStats.status, 401, 'Unauthenticated /api/stats must return 401');
    const unauthDocs = await fetch(`${baseUrl}/api/doctors`);
    assert.strictEqual(unauthDocs.status, 401, 'Unauthenticated /api/doctors must return 401');
    const unauthPats = await fetch(`${baseUrl}/api/patients`);
    assert.strictEqual(unauthPats.status, 401, 'Unauthenticated /api/patients must return 401');
    console.log('[Integration] Route protection verified: all unauthenticated requests blocked with 401.');

    // 4. Test login with invalid TOTP code
    console.log('[Integration] Testing login with invalid code (expect 401)...');
    const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '000000' }),
    });
    assert.strictEqual(badLoginRes.status, 401, 'Invalid TOTP code must return 401');

    // 5. Test login with valid time-based TOTP code
    const validTOTP = generateTOTP(setupData.secret);
    console.log(`[Integration] Testing login with valid TOTP code: ${validTOTP}...`);
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: validTOTP }),
    });
    assert.strictEqual(loginRes.status, 200, 'Valid TOTP code must return 200');
    const loginData = await loginRes.json();
    assert(loginData.token, 'Login response must contain session token');
    assert.strictEqual(loginData.duration_minutes, 15, 'Session duration must be 15 minutes');
    const authToken = loginData.token;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    };
    console.log('[Integration] Super Admin logged in with 15-minute session token.');

    // 6. Test GET /api/auth/session
    console.log('[Integration] Testing GET /api/auth/session...');
    const sessionRes = await fetch(`${baseUrl}/api/auth/session`, { headers: authHeaders });
    assert.strictEqual(sessionRes.status, 200);
    const sessionData = await sessionRes.json();
    assert.strictEqual(sessionData.valid, true);
    assert(sessionData.remaining_seconds > 850 && sessionData.remaining_seconds <= 900, 'Remaining time should be ~15m (850-900s)');
    console.log(`[Integration] Session valid. Remaining: ${sessionData.remaining_seconds}s (~${Math.round(sessionData.remaining_seconds / 60)}m).`);

    // 7. Test protected /api/stats with Bearer token
    console.log('[Integration] Testing GET /api/stats with valid session token...');
    const statsRes = await fetch(`${baseUrl}/api/stats`, { headers: authHeaders });
    assert.strictEqual(statsRes.status, 200);
    const stats = await statsRes.json();
    assert(stats.doctors !== undefined, 'Stats should contain doctors object');
    assert(stats.patients !== undefined, 'Stats should contain patients object');
    console.log('[Integration] Stats received successfully:', stats);

    // 8. Test protected /api/doctors with Bearer token
    console.log('[Integration] Testing GET /api/doctors with valid session token...');
    const docRes = await fetch(`${baseUrl}/api/doctors`, { headers: authHeaders });
    assert.strictEqual(docRes.status, 200);
    const docData = await docRes.json();
    assert(Array.isArray(docData.items), 'Doctors response should have items array');
    console.log(`[Integration] Doctors retrieved: ${docData.total}`);

    // 9. Test protected /api/patients with Bearer token
    console.log('[Integration] Testing GET /api/patients with valid session token...');
    const patRes = await fetch(`${baseUrl}/api/patients`, { headers: authHeaders });
    assert.strictEqual(patRes.status, 200);
    const patData = await patRes.json();
    assert(Array.isArray(patData.items), 'Patients response should have items array');
    console.log(`[Integration] Patients retrieved: ${patData.total}`);

    // 10. Test PUT /api/patients/:id with Bearer token
    if (patData.items.length > 0) {
      const testPatId = patData.items[0].clerk_user_id;
      console.log(`[Integration] Testing PUT /api/patients/${testPatId}...`);
      const updateRes = await fetch(`${baseUrl}/api/patients/${testPatId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          display_name: 'Test 2FA Verified Patient',
          email: '2fa.patient@example.com',
          phone: '+1 555-0999',
          gender: 'Female',
          notes: 'Session-authenticated note',
        }),
      });
      assert.strictEqual(updateRes.status, 200);
      const updateData = await updateRes.json();
      assert.strictEqual(updateData.patient.display_name, 'Test 2FA Verified Patient');
      console.log('[Integration] Patient update verified successfully with session token!');
    }

    // 11. Test POST /api/auth/logout
    console.log('[Integration] Testing POST /api/auth/logout...');
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(logoutRes.status, 200);

    // 12. Verify revoked session receives 401
    const postLogoutStats = await fetch(`${baseUrl}/api/stats`, { headers: authHeaders });
    assert.strictEqual(postLogoutStats.status, 401, 'Revoked session token must receive 401');
    console.log('[Integration] Post-logout rejection verified: 401 returned.');

    console.log('[Integration] All Super Admin 2FA & Management API endpoints verified successfully!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    console.log('[Integration] Test server closed cleanly.');
  }
}

runIntegrationChecks().catch((err) => {
  console.error('[Integration Failed]', err);
  process.exit(1);
});
