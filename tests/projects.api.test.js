// Verify project responses and task links through the public API.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, createTask, createProject, expectError } = require('./helpers');

test('project CRUD, duplicate names, project tasks and deletion integrity', async testContext => {
  const api = await startApp();
  testContext.after(() => api.close());
  assert.deepEqual((await api.request('/projects')).body.data, []);
  const project = await createProject(api, {
    name: ' Product '
  });
  assert.equal(project.name, 'Product');
  assert.equal(project.status, 'active');
  assert.deepEqual((await api.request('/projects/' + project.id)).body.data, project);
  assert.deepEqual((await api.request('/projects')).body.data, [ project ]);
  expectError(await api.request('/projects', 'POST', {
    name: 'PRODUCT'
  }), 409, 'PROJECT_NAME_EXISTS');
  const second = await createProject(api, {
    name: 'Second project'
  });
  expectError(await api.request('/projects/' + second.id, 'PUT', {
    name: 'product'
  }), 409, 'PROJECT_NAME_EXISTS');
  const update = await api.request('/projects/' + project.id, 'PUT', {
    description: 'New description',
    status: 'on_hold'
  });
  assert.equal(update.status, 200);
  assert.equal(update.body.data.description, 'New description');
  assert.equal(update.body.data.name, 'Product');
  assert.equal(update.body.data.status, 'on_hold');
  const task = await createTask(api, {
    projectId: project.id
  });
  await createTask(api);
  const list = await api.request('/projects/' + project.id + '/tasks?limit=1');
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.data, [ task ]);
  assert.equal(list.body.pagination.totalTasks, 1);
  expectError(await api.request('/projects/' + project.id, 'DELETE'), 409, 'PROJECT_HAS_ACTIVE_TASKS');
  assert.equal((await api.request('/projects/' + project.id)).status, 200);
  await api.request('/tasks/' + task.id, 'PUT', {
    status: 'completed'
  });
  const cancelled = await createTask(api, {
    projectId: project.id,
    status: 'cancelled'
  });
  const removed = await api.request('/projects/' + project.id, 'DELETE');
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body.data, {
    id: project.id,
    unlinkedTasks: 2
  });
  for (const id of [ task.id, cancelled.id ]) {
    assert.equal((await api.request('/tasks/' + id)).body.data.projectId, null);
  }
  for (const [ route, method, body ] of [
    [ '/projects/' + project.id, 'GET' ],
    [
      '/projects/' + project.id,
      'PUT',
      {
        name: 'Changed'
      }
    ],
    [ '/projects/' + project.id, 'DELETE' ],
    [ '/projects/' + project.id + '/tasks', 'GET' ]
  ]) {
    expectError(await api.request(route, method, body), 404, 'PROJECT_NOT_FOUND');
  }
  assert.equal((await api.request('/projects/' + second.id, 'DELETE')).status, 200);
});

test('project validation rejects missing, malformed, immutable and unknown fields', async testContext => {
  const api = await startApp();
  testContext.after(() => api.close());
  const project = await createProject(api);
  for (const body of [
    {},
    {
      name: 'ab'
    },
    {
      name: 42
    },
    {
      name: 'x'.repeat(101)
    },
    {
      name: 'Valid',
      description: 42
    },
    {
      name: 'Valid',
      description: 'x'.repeat(1001)
    },
    {
      name: 'Valid',
      status: 'bad'
    },
    {
      name: 'Valid',
      id: 'client'
    },
    {
      name: 'Valid',
      extra: true
    },
    []
  ]) {
    expectError(await api.request('/projects', 'POST', body), 400, 'VALIDATION_ERROR');
  }
  for (const body of [
    {},
    {
      name: ''
    },
    {
      status: 'bad'
    },
    {
      updatedAt: 'client'
    },
    {
      extra: true
    }
  ]) {
    expectError(await api.request('/projects/' + project.id, 'PUT', body), 400, 'VALIDATION_ERROR');
  }
  expectError(await api.request('/projects/' + project.id + '/tasks?limit=0'), 400, 'INVALID_QUERY');
});
