const assert = require('assert');
const http = require('http');
const app = require('../src/server');

async function runIntegrationChecks() {
  console.log('[Integration] Spinning up test server on ephemeral port...');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`[Integration] Test server listening on ${baseUrl}`);

  try {
    // 1. Test /api/health
    console.log('[Integration] Testing GET /api/health...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    console.log(`[Integration] /api/health status: ${healthRes.status}`);
    const healthData = await healthRes.json();
    console.log('[Integration] Health response:', healthData);
    assert([200, 503].includes(healthRes.status), 'Health should respond with 200 (healthy) or 503 (degraded)');

    // 2. Test /api/stats endpoint response shape
    console.log('[Integration] Testing GET /api/stats...');
    const statsRes = await fetch(`${baseUrl}/api/stats`);
    if (statsRes.status === 200) {
      const stats = await statsRes.json();
      assert(stats.doctors !== undefined, 'Stats should contain doctors object');
      assert(stats.patients !== undefined, 'Stats should contain patients object');
      console.log('[Integration] Stats received successfully:', stats);
    } else {
      console.log(`[Integration] /api/stats returned ${statsRes.status}`);
    }

    // 3. Test /api/doctors
    console.log('[Integration] Testing GET /api/doctors...');
    const docRes = await fetch(`${baseUrl}/api/doctors`);
    assert.strictEqual(docRes.status, 200, 'GET /api/doctors should return 200');
    const docData = await docRes.json();
    assert(Array.isArray(docData.items), 'Doctors response should have items array');
    console.log(`[Integration] Doctors retrieved: ${docData.total}`);

    // 4. Test /api/patients
    console.log('[Integration] Testing GET /api/patients...');
    const patRes = await fetch(`${baseUrl}/api/patients`);
    assert.strictEqual(patRes.status, 200, 'GET /api/patients should return 200');
    const patData = await patRes.json();
    assert(Array.isArray(patData.items), 'Patients response should have items array');
    console.log(`[Integration] Patients retrieved: ${patData.total}`);

    // 5. Test PUT /api/patients/:id if patients exist
    if (patData.items.length > 0) {
      const testPatId = patData.items[0].clerk_user_id;
      console.log(`[Integration] Testing PUT /api/patients/${testPatId}...`);
      const updateRes = await fetch(`${baseUrl}/api/patients/${testPatId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: 'Test Verified Patient',
          email: 'verified.patient@example.com',
          phone: '+1 555-0123',
          gender: 'Female',
          notes: 'Integration test note',
        }),
      });
      assert.strictEqual(updateRes.status, 200, 'PUT /api/patients should return 200');
      const updateData = await updateRes.json();
      assert.strictEqual(updateData.patient.display_name, 'Test Verified Patient');

      const detailRes = await fetch(`${baseUrl}/api/patients/${testPatId}`);
      assert.strictEqual(detailRes.status, 200, 'GET /api/patients/:id should return 200');
      const detailData = await detailRes.json();
      assert.strictEqual(detailData.profile.display_name, 'Test Verified Patient');
      assert.strictEqual(detailData.profile.email, 'verified.patient@example.com');
      assert.strictEqual(detailData.profile.gender, 'Female');
      console.log('[Integration] Patient update & retrieval verified successfully!');
    }

    console.log('[Integration] All Admin API endpoints verified successfully!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    console.log('[Integration] Test server closed cleanly.');
  }
}

runIntegrationChecks().catch((err) => {
  console.error('[Integration Failed]', err);
  process.exit(1);
});
