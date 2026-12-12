// Each API test uses temporary storage and an ephemeral HTTP port.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

async function startApp(options = {}) {
  const dataDir = options.dataDir || await fs.mkdtemp(path.join(os.tmpdir(), 'taskflow-test-'));
  let server;
  try {
    const app = createApp({
      dataDir: dataDir,
      logEnabled: false,
      logToFile: false,
      ...options
    });
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    return {
      baseUrl: baseUrl,
      dataDir: dataDir,
      async request(route, method = 'GET', body) {
        const response = await fetch(baseUrl + route, {
          method: method,
          headers: body === undefined ? {} : {
            'Content-Type': 'application/json'
          },
          body: body === undefined ? undefined : JSON.stringify(body)
        });
        return {
          status: response.status,
          headers: response.headers,
          body: await response.json()
        };
      },
      async close({
        removeData = true
      } = {}) {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        if (removeData) {
          await fs.rm(dataDir, {
            recursive: true,
            force: true
          });
        }
      }
    };
  } catch (error) {
    if (server) {
      server.close();
    }
    if (!options.dataDir) {
      await fs.rm(dataDir, {
        recursive: true,
        force: true
      });
    }
    throw error;
  }
}

async function createTask(api, fields = {}) {
  const result = await api.request('/tasks', 'POST', {
    title: 'Example task',
    assignee: 'Alex',
    ...fields
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.success, true);
  return result.body.data;
}

async function createProject(api, fields = {}) {
  const result = await api.request('/projects', 'POST', {
    name: 'Example project',
    ...fields
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.success, true);
  return result.body.data;
}

function expectError(result, status, code) {
  assert.equal(result.status, status);
  assert.equal(result.body.success, false);
  assert.equal(result.body.error.code, code);
}

module.exports = {
  startApp: startApp,
  createTask: createTask,
  createProject: createProject,
  expectError: expectError
};
