// Check shared HTTP behavior, error responses, and request logging.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { startApp, expectError } = require('./helpers');

test('health, standard 404, malformed JSON, body limit and server header', async testContext => {
  const api = await startApp();
  testContext.after(() => api.close());
  const health = await api.request('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.data.status, 'ok');
  assert.ok(health.body.data.uptime >= 0);
  assert.ok(!Number.isNaN(Date.parse(health.body.data.timestamp)));
  assert.equal(health.headers.get('x-powered-by'), null);
  expectError(await api.request('/unknown'), 404, 'ROUTE_NOT_FOUND');
  for (const [ body, status, code ] of [
    [ '{"title":', 400, 'INVALID_JSON' ],
    [ JSON.stringify({
      title: 'x'.repeat(101 * 1024)
    }), 413, 'PAYLOAD_TOO_LARGE' ]
  ]) {
    const response = await fetch(api.baseUrl + '/tasks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: body
    });
    expectError({
      status: response.status,
      body: await response.json()
    }, status, code);
  }
});

test('production environment hides stack traces for validation and storage errors', async testContext => {
  const api = await startApp({
    env: 'production'
  });
  testContext.after(() => api.close());
  const invalidResponse = await api.request('/tasks', 'POST', {});
  expectError(invalidResponse, 400, 'VALIDATION_ERROR');
  assert.equal('stack' in invalidResponse.body.error, false);
  await fs.writeFile(path.join(api.dataDir, 'tasks.json'), 'broken');
  const result = await api.request('/tasks');
  expectError(result, 500, 'DATA_FILE_CORRUPTED');
  assert.equal('stack' in result.body.error, false);
  assert.equal(JSON.stringify(result.body).includes(api.dataDir), false);
  assert.equal(await fs.readFile(path.join(api.dataDir, 'tasks.json'), 'utf8'), 'broken');
});

test('logger writes the expected health line through logWrite', async testContext => {
  const lines = [];
  const api = await startApp({
    logEnabled: true,
    logWrite: line => lines.push(line)
  });
  testContext.after(() => api.close());
  await api.request('/health');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\[.+\] GET \/health 200 - \d+ms$/);
});
