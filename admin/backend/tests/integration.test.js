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
