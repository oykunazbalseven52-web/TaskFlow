// Exercise task behavior through HTTP requests using isolated storage.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, createTask, createProject, expectError } = require('./helpers');

async function setup(testContext) {
  const api = await startApp();
  testContext.after(() => api.close());
  return api;
}

test('task CRUD, defaults, partial updates, completedAt and GET after DELETE', async testContext => {
  const api = await setup(testContext);
  const emptyResponse = await api.request('/tasks');
  assert.equal(emptyResponse.status, 200);
  assert.deepEqual(emptyResponse.body.data, []);
  assert.deepEqual(emptyResponse.body.pagination, {
    currentPage: 1,
    pageSize: 10,
    totalTasks: 0,
    totalPages: 1
  });
  const task = await createTask(api, {
    title: '  First task  ',
    assignee: ' Alex '
  });
  assert.equal(task.title, 'First task');
  assert.equal(task.assignee, 'Alex');
  assert.equal(task.priority, 'medium');
  assert.equal(task.status, 'pending');
  assert.equal(task.completedAt, null);
  assert.equal(task.projectId, null);
  assert.equal(task.dueDate, null);
  assert.equal(task.description, '');
  assert.equal(task.createdAt, task.updatedAt);
  assert.ok(!Number.isNaN(Date.parse(task.createdAt)));
  assert.deepEqual((await api.request('/tasks/' + task.id)).body.data, task);
  assert.equal((await api.request('/tasks')).body.data.length, 1);
  const completedResponse = await api.request('/tasks/' + task.id, 'PUT', {
    status: 'completed'
  });
  assert.equal(completedResponse.status, 200);
  assert.ok(!Number.isNaN(Date.parse(completedResponse.body.data.completedAt)));
  assert.equal(completedResponse.body.data.title, task.title);
  const unchangedResponse = await api.request('/tasks/' + task.id, 'PUT', {
    description: 'changed'
  });
  assert.equal(unchangedResponse.body.data.completedAt, completedResponse.body.data.completedAt);
  assert.equal((await api.request('/tasks/' + task.id, 'PUT', {
    status: 'pending'
  })).body.data.completedAt, null);
  const completedTask = await createTask(api, {
    status: 'completed'
  });
  assert.equal(completedTask.completedAt, completedTask.createdAt);
  const deleted = await api.request('/tasks/' + task.id, 'DELETE');
  assert.equal(deleted.status, 200);
  assert.deepEqual(deleted.body.data, {
    id: task.id
  });
  for (const method of [ 'GET', 'PUT', 'DELETE' ]) {
    expectError(await api.request('/tasks/' + task.id, method, method === 'PUT' ? {
      title: 'Changed'
    } : undefined), 404, 'TASK_NOT_FOUND');
  }
});

test('all task body validation paths reject invalid input', async testContext => {
  const api = await setup(testContext);
  const task = await createTask(api);
  const invalidInputs = [
    [ 'title', undefined ],
    [ 'title', '' ],
    [ 'title', 'ab' ],
    [ 'title', 'x'.repeat(101) ],
    [ 'title', 42 ],
    [ 'assignee', undefined ],
    [ 'assignee', '' ],
    [ 'assignee', 'a' ],
    [ 'assignee', 'x'.repeat(51) ],
    [ 'assignee', 42 ],
    [ 'description', 42 ],
    [ 'description', 'x'.repeat(1001) ],
    [ 'priority', 'critical' ],
    [ 'priority', null ],
    [ 'status', 'done' ],
    [ 'status', 42 ],
    [ 'dueDate', 'invalid' ],
    [ 'dueDate', '2027-02-30' ],
    [ 'dueDate', 42 ],
    [ 'projectId', '' ],
    [ 'projectId', 42 ],
    [ 'unknown', 'value' ],
    ...[ 'id', 'createdAt', 'updatedAt', 'completedAt' ].map(field => [ field, 'client' ])
  ];
  for (const [ field, value ] of invalidInputs) {
    const input = {
      title: 'Valid title',
      assignee: 'Alex',
      [field]: value
    };
    const result = await api.request('/tasks', 'POST', input);
    expectError(result, 400, 'VALIDATION_ERROR');
    assert.ok(result.body.error.details.some(detail => detail.field === field), field);
  }
  for (const body of [
    [],
    {},
    {
      title: ''
    },
    {
      assignee: ''
    },
    {
      id: 'client'
    },
    {
      createdAt: 'client'
    },
    {
      updatedAt: 'client'
    },
    {
      completedAt: 'client'
    },
    {
      unknown: true
    },
    {
      priority: 'bad'
    },
    {
      status: 'bad'
    },
    {
      dueDate: '2027-02-30'
    }
  ]) {
    expectError(await api.request('/tasks/' + task.id, 'PUT', body), 400, 'VALIDATION_ERROR');
  }
  expectError(await api.request('/tasks', 'POST', []), 400, 'VALIDATION_ERROR');
  for (const method of [ 'POST', 'PUT' ]) {
    expectError(await api.request(method === 'POST' ? '/tasks' : '/tasks/' + task.id, method, {
      title: 'Valid title',
      assignee: 'Alex',
      projectId: 'missing'
    }), 400, 'INVALID_PROJECT_ID');
  }
  assert.equal((await api.request('/tasks/' + task.id)).body.data.title, task.title);
});

test('search, assignee route, combined filters, pagination and sorting', async testContext => {
  const api = await setup(testContext);
  const project = await createProject(api);
  const urgentTask = await createTask(api, {
    title: 'Zulu API',
    description: 'needle',
    priority: 'urgent',
    projectId: project.id,
    dueDate: null
  });
  const lowPriorityTask = await createTask(api, {
    title: 'alpha',
    description: 'API client',
    priority: 'low',
    assignee: 'alex',
    status: 'completed',
    dueDate: '2027-01-01'
  });
  const highPriorityTask = await createTask(api, {
    title: 'Beta',
    priority: 'high',
    assignee: 'Sam',
    projectId: project.id,
    dueDate: '2027-02-01'
  });
  const mediumPriorityTask = await createTask(api, {
    title: 'Gamma',
    priority: 'medium',
    assignee: 'Sam'
  });
  const taskIds = result => result.body.data.map(task => task.id);
  const search = await api.request('/tasks/search?keyword=aPi');
  assert.equal(search.status, 200);
  assert.deepEqual(new Set(taskIds(search)), new Set([ urgentTask.id, lowPriorityTask.id ]));
  assert.deepEqual((await api.request('/tasks/search?keyword=NEEDLE')).body.data.map(task => task.id), [ urgentTask.id ]);
  assert.deepEqual(new Set(taskIds(await api.request('/tasks/assignee/AlEx'))), new Set([ urgentTask.id, lowPriorityTask.id ]));
  assert.deepEqual(taskIds(await api.request(`/tasks?status=pending&priority=urgent&projectId=${project.id}&assignee=alex`)), [ urgentTask.id ]);
  const page = await api.request('/tasks?sort=title&order=asc&page=2&limit=2');
  assert.deepEqual(taskIds(page), [ mediumPriorityTask.id, urgentTask.id ]);
  assert.deepEqual(page.body.pagination, {
    currentPage: 2,
    pageSize: 2,
    totalTasks: 4,
    totalPages: 2
  });
  assert.deepEqual(taskIds(await api.request('/tasks?sort=priority&order=asc')), [ lowPriorityTask.id, mediumPriorityTask.id, highPriorityTask.id, urgentTask.id ]);
  assert.deepEqual(taskIds(await api.request('/tasks?sort=priority&order=desc')), [ urgentTask.id, highPriorityTask.id, mediumPriorityTask.id, lowPriorityTask.id ]);
  for (const order of [ 'asc', 'desc' ]) {
    const sorted = taskIds(await api.request('/tasks?sort=dueDate&order=' + order));
    assert.deepEqual(sorted.slice(0, 2), order === 'asc' ? [ lowPriorityTask.id, highPriorityTask.id ] : [ highPriorityTask.id, lowPriorityTask.id ]);
    assert.deepEqual(new Set(sorted.slice(2)), new Set([ urgentTask.id, mediumPriorityTask.id ]));
  }
  assert.deepEqual((await api.request('/tasks?page=20')).body.data, []);
});

test('invalid query parameters return INVALID_QUERY', async testContext => {
  const api = await setup(testContext);
  for (const query of [
    'unknown=x',
    'status=bad',
    'priority=bad',
    'page=0',
    'page=-1',
    'page=1.5',
    'page=abc',
    'limit=0',
    'limit=101',
    'sort=id',
    'order=up',
    'assignee=',
    'projectId=',
    'status=pending&status=completed',
    'page=1&page=2'
  ]) {
    expectError(await api.request('/tasks?' + query), 400, 'INVALID_QUERY');
  }
  for (const query of [
    '',
    '?keyword=',
    '?keyword=' + 'a'.repeat(101),
    '?keyword=ok&status=pending',
    '?keyword=ok&limit=101',
    '?keyword=a&keyword=b'
  ]) {
    expectError(await api.request('/tasks/search' + query), 400, 'INVALID_QUERY');
  }
  expectError(await api.request('/tasks/assignee/Alex?assignee=x'), 400, 'INVALID_QUERY');
  expectError(await api.request('/tasks/assignee/Alex?status=bad'), 400, 'INVALID_QUERY');
  assert.equal((await api.request('/tasks/assignee/Alex?status=pending')).status, 200);
});

test('50 parallel POST requests persist 50 unique tasks across app recreation', async testContext => {
  const api = await startApp();
  let restarted;
  testContext.after(async () => {
    if (restarted) {
      await restarted.close();
    } else {
      await api.close();
    }
  });
  const tasks = await Promise.all(Array.from({
    length: 50
  }, (_, index) => createTask(api, {
    title: 'Concurrent ' + index
  })));
  assert.equal(new Set(tasks.map(task => task.id)).size, 50);
  assert.equal((await api.request('/tasks?limit=100')).body.pagination.totalTasks, 50);
  await api.close({
    removeData: false
  });
  restarted = await startApp({
    dataDir: api.dataDir
  });
  const persisted = await restarted.request('/tasks?limit=100');
  assert.equal(persisted.body.data.length, 50);
  assert.deepEqual(new Set(persisted.body.data.map(task => task.id)), new Set(tasks.map(task => task.id)));
});
