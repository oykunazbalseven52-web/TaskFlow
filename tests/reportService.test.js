// Fixed dates keep report calculations independent of the current time.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const reportService = require('../src/services/reportService');
const now = new Date('2026-12-10T00:00:00Z');

const projects = [
  {
    id: 'p',
    name: 'Product'
  },
  {
    id: 'empty',
    name: 'Empty'
  }
];

const tasks = [
  {
    id: 'a',
    status: 'pending',
    priority: 'urgent',
    assignee: 'Alex',
    projectId: 'p',
    dueDate: '2026-12-07T00:00:00Z'
  },
  {
    id: 'b',
    status: 'in_progress',
    priority: 'high',
    assignee: 'alex',
    projectId: 'p',
    dueDate: '2026-12-09T00:00:00Z'
  },
  {
    id: 'c',
    status: 'completed',
    priority: 'medium',
    assignee: 'Sam',
    projectId: 'p',
    dueDate: '2026-12-01T00:00:00Z'
  },
  {
    id: 'd',
    status: 'cancelled',
    priority: 'low',
    assignee: 'Sam',
    projectId: null,
    dueDate: '2026-12-01T00:00:00Z'
  }
];

const expected = {
  summary: {
    totalTasks: 4,
    completedTasks: 1,
    pendingTasks: 1,
    inProgressTasks: 1,
    cancelledTasks: 1,
    overdueTasks: 2,
    completionRate: 25
  },
  completed: {
    completedTasks: 1,
    totalTasks: 4,
    completionRate: 25
  },
  pending: {
    pendingTasks: 1,
    inProgressTasks: 1,
    highPriorityPendingCount: 2,
    highPriorityPendingTasks: tasks.slice(0, 2)
  },
  priority: {
    totalTasks: 4,
    distribution: Object.fromEntries([ 'low', 'medium', 'high', 'urgent' ].map(priority => [
      priority,
      {
        count: 1,
        percentage: 25
      }
    ]))
  },
  assignees: [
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
  ],
  projects: [
    {
      projectId: 'p',
      projectName: 'Product',
      totalTasks: 3,
      completedTasks: 1,
      pendingTasks: 1,
      inProgressTasks: 1,
      completionPercentage: 33.33
    },
    {
      projectId: 'empty',
      projectName: 'Empty',
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      completionPercentage: 0
    },
    {
      projectId: null,
      projectName: 'Unassigned',
      totalTasks: 1,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      completionPercentage: 0
    }
  ],
  overdue: {
    count: 2,
    tasks: [
      {
        ...tasks[0],
        daysOverdue: 3
      },
      {
        ...tasks[1],
        daysOverdue: 1
      }
    ]
  }
};

test('percentage handles zero and rounds to two decimals', () => {
  assert.equal(reportService.percentage(0, 0), 0);
  assert.equal(reportService.percentage(1, 3), 33.33);
});

for (const name of Object.keys(expected)) {
  test(`build${name} fixed fixture`, () => {
    const buildReport = reportService['build' + name[0].toUpperCase() + name.slice(1)];
    assert.deepEqual(buildReport(tasks, name === 'projects' ? projects : now), expected[name]);
  });
}

test('empty datasets return zero counts and empty lists', () => {
  assert.deepEqual(reportService.buildSummary([], now), {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    cancelledTasks: 0,
    overdueTasks: 0,
    completionRate: 0
  });
  assert.deepEqual(reportService.buildCompleted([]), {
    completedTasks: 0,
    totalTasks: 0,
    completionRate: 0
  });
  assert.deepEqual(reportService.buildPending([]), {
    pendingTasks: 0,
    inProgressTasks: 0,
    highPriorityPendingCount: 0,
    highPriorityPendingTasks: []
  });
  assert.deepEqual(reportService.buildPriority([]), {
    totalTasks: 0,
    distribution: Object.fromEntries([ 'low', 'medium', 'high', 'urgent' ].map(priority => [
      priority,
      {
        count: 0,
        percentage: 0
      }
    ]))
  });
  assert.deepEqual(reportService.buildAssignees([]), []);
  assert.deepEqual(reportService.buildProjects([], []), []);
  assert.deepEqual(reportService.buildOverdue([], now), {
    count: 0,
    tasks: []
  });
});

test('overdue boundary excludes due now, future, null and finished tasks', () => {
  for (const dueDate of [ null, now.toISOString(), '2027-01-01' ]) {
    assert.equal(reportService.isOverdue({
      status: 'pending',
      dueDate: dueDate
    }, now), false);
  }
  for (const status of [ 'completed', 'cancelled' ]) {
    assert.equal(reportService.isOverdue({
      status: status,
      dueDate: '2020-01-01'
    }, now), false);
  }
});
