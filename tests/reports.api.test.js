// Use known task counts to check every report response.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, createTask, createProject } = require('./helpers');

test('all seven report endpoints calculate known data and exclude finished overdue tasks', async testContext => {
  const api = await startApp();
  testContext.after(() => api.close());
  const project = await createProject(api);
  const rows = [];
  for (const [ status, priority, assignee ] of [
    [ 'pending', 'urgent', 'Alex' ],
    [ 'in_progress', 'high', 'Alex' ],
    [ 'completed', 'medium', 'Sam' ],
    [ 'cancelled', 'low', 'Sam' ]
  ]) {
    rows.push(await createTask(api, {
      status: status,
      priority: priority,
      assignee: assignee,
      projectId: project.id,
      dueDate: '2000-01-01'
    }));
  }
  const reports = {};
  for (const name of [ 'summary', 'completed', 'pending', 'priority', 'assignees', 'projects', 'overdue' ]) {
    const result = await api.request('/reports/' + name);
    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    reports[name] = result.body.data;
  }
  assert.deepEqual(reports.summary, {
    totalTasks: 4,
    completedTasks: 1,
    pendingTasks: 1,
    inProgressTasks: 1,
    cancelledTasks: 1,
    overdueTasks: 2,
    completionRate: 25
  });
  assert.deepEqual(reports.completed, {
    completedTasks: 1,
    totalTasks: 4,
    completionRate: 25
  });
  assert.deepEqual(reports.pending, {
    pendingTasks: 1,
    inProgressTasks: 1,
    highPriorityPendingCount: 2,
    highPriorityPendingTasks: rows.slice(0, 2)
  });
  assert.deepEqual(reports.priority, {
    totalTasks: 4,
    distribution: Object.fromEntries([ 'low', 'medium', 'high', 'urgent' ].map(priority => [
      priority,
      {
        count: 1,
        percentage: 25
      }
    ]))
  });
  assert.deepEqual(reports.assignees, [
    {
      assignee: 'Alex',
      totalTasks: 2,
      completedTasks: 0,
      pendingTasks: 1,
      inProgressTasks: 1,
      completionRate: 0
    },
    {
      assignee: 'Sam',
      totalTasks: 2,
      completedTasks: 1,
      pendingTasks: 0,
      inProgressTasks: 0,
      completionRate: 50
    }
  ]);
  assert.deepEqual(reports.projects, [
    {
      projectId: project.id,
      projectName: project.name,
      totalTasks: 4,
      completedTasks: 1,
      pendingTasks: 1,
      inProgressTasks: 1,
      completionPercentage: 25
    }
  ]);
  assert.equal(reports.overdue.count, 2);
  assert.deepEqual(reports.overdue.tasks.map(task => task.id), rows.slice(0, 2).map(task => task.id));
  for (const task of reports.overdue.tasks) {
    assert.ok(Number.isInteger(task.daysOverdue) && task.daysOverdue > 0);
  }
});

test('empty reports return zeros and empty lists', async testContext => {
  const api = await startApp();
  testContext.after(() => api.close());
  const expected = {
    summary: {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      cancelledTasks: 0,
      overdueTasks: 0,
      completionRate: 0
    },
    completed: {
      completedTasks: 0,
      totalTasks: 0,
      completionRate: 0
    },
    pending: {
      pendingTasks: 0,
      inProgressTasks: 0,
      highPriorityPendingCount: 0,
      highPriorityPendingTasks: []
    },
    priority: {
      totalTasks: 0,
      distribution: Object.fromEntries([ 'low', 'medium', 'high', 'urgent' ].map(priority => [
        priority,
        {
          count: 0,
          percentage: 0
        }
      ]))
    },
    assignees: [],
    projects: [],
    overdue: {
      count: 0,
      tasks: []
    }
  };
  for (const [ name, data ] of Object.entries(expected)) {
    const result = await api.request('/reports/' + name);
    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    assert.deepEqual(result.body.data, data);
  }
});
