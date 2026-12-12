// Regression tests for edge cases found during code review.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, createTask, createProject, expectError } = require('./helpers');

test('malformed URL encoding returns 400 BAD_REQUEST instead of 500', async (testContext) => {
  const api = await startApp();
  testContext.after(() => api.close());

  expectError(await api.request('/tasks/%E0%A4%A'), 400, 'BAD_REQUEST');
});

test('repeated projectId or assignee query parameters return 400 INVALID_QUERY', async (testContext) => {
  const api = await startApp();
  testContext.after(() => api.close());

  expectError(await api.request('/tasks?projectId=a&projectId=b'), 400, 'INVALID_QUERY');
  expectError(await api.request('/tasks?assignee=a&assignee=b'), 400, 'INVALID_QUERY');
});

test('non-JSON Content-Type gets a helpful validation message', async (testContext) => {
  const api = await startApp();
  testContext.after(() => api.close());

  const response = await fetch(api.baseUrl + '/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{"title":"Some task","assignee":"Alex"}',
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.match(body.error.details[0].message, /Content-Type: application\/json/);
});

test('date-only dueDate is stored as the end of that day (UTC)', async (testContext) => {
  const api = await startApp();
  testContext.after(() => api.close());

  const task = await createTask(api, { dueDate: '2027-01-31' });
  assert.equal(task.dueDate, '2027-01-31T23:59:59.999Z');
});

test('sub-list routes filter by status', async (testContext) => {
  const api = await startApp();
  testContext.after(() => api.close());

  const project = await createProject(api);
  await createTask(api, { assignee: 'Alex', projectId: project.id, status: 'pending' });
  const done = await createTask(api, { assignee: 'Alex', projectId: project.id, status: 'completed' });

  const byAssignee = await api.request('/tasks/assignee/alex?status=completed');
  assert.equal(byAssignee.status, 200);
  assert.deepEqual(byAssignee.body.data.map((task) => task.id), [done.id]);

  const byProject = await api.request(`/projects/${project.id}/tasks?status=completed`);
  assert.equal(byProject.status, 200);
  assert.deepEqual(byProject.body.data.map((task) => task.id), [done.id]);
});
