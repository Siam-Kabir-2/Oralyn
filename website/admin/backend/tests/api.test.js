const assert = require('assert');
const app = require('../src/server');

console.log('[Smoke Test] Testing Admin Backend Server Initialization...');

assert.strictEqual(typeof app, 'function', 'Express app should be an initialized function');

// Test route definitions exist
const routes = [];
app._router.stack.forEach((middleware) => {
  if (middleware.route) {
    routes.push(middleware.route.path);
  } else if (middleware.name === 'router') {
    middleware.handle.stack.forEach((handler) => {
      if (handler.route) {
        routes.push(handler.route.path);
      }
    });
  }
});

console.log(`[Smoke Test] Registered ${routes.length} route endpoints.`);
assert(routes.length >= 5, 'Should have registered health, doctors, patients, and stats endpoints');

console.log('[Smoke Test] Admin Backend verified successfully.');
