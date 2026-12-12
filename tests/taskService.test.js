// Small fixtures make filtering, sorting, and status changes easy to follow.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { filterTasks, searchTasks, sortTasks, paginate, applyCompletedAt } = require('../src/services/taskService');
const tasks = [
  {
    id: 'a',
    title: 'Zulu',
    description: 'API work',
    assignee: 'Alex',
    status: 'pending',
    priority: 'urgent',
    projectId: 'p',
    dueDate: null,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-03'
  },
  {
    id: 'b',
    title: 'alpha',
    description: 'Other',
    assignee: 'alex',
    status: 'completed',
    priority: 'low',
    projectId: null,
    dueDate: '2026-02-01',
    createdAt: '2026-01-02',
    updatedAt: '2026-01-02'
  },
  {
    id: 'c',
    title: 'Beta',
    description: 'api client',
    assignee: 'Sam',
    status: 'pending',
    priority: 'high',
    projectId: 'p',
    dueDate: '2026-03-01',
    createdAt: '2026-01-03',
    updatedAt: '2026-01-01'
  },
  {
    id: 'd',
    title: 'Gamma',
    description: '',
    assignee: 'Sam',
    status: 'in_progress',
    priority: 'medium',
    projectId: 'q',
    dueDate: null,
    createdAt: '2026-01-04',
    updatedAt: '2026-01-04'
  }
];

const taskIds = items => items.map(task => task.id);

test('filters individually and together; assignee is case insensitive', () => {
  assert.deepEqual(taskIds(filterTasks(tasks)), [ 'a', 'b', 'c', 'd' ]);
  for (const [ query, expected ] of [
    [
      {
        status: 'pending'
      },
      [ 'a', 'c' ]
    ],
    [
      {
        priority: 'low'
      },
      [ 'b' ]
    ],
    [
      {
        projectId: 'p'
      },
      [ 'a', 'c' ]
    ],
    [
      {
        assignee: ' ALEX '
      },
      [ 'a', 'b' ]
    ],
    [
      {
        status: 'pending',
        priority: 'urgent',
        projectId: 'p',
        assignee: 'alex'
      },
      [ 'a' ]
    ],
    [
      {
        status: 'cancelled'
      },
      []
    ]
  ]) {
    assert.deepEqual(taskIds(filterTasks(tasks, query)), expected);
  }
});

test('search matches title and description without case sensitivity', () => {
  assert.deepEqual(taskIds(searchTasks(tasks, ' API ')), [ 'a', 'c' ]);
  assert.deepEqual(taskIds(searchTasks(tasks, 'ALPHA')), [ 'b' ]);
  assert.deepEqual(searchTasks(tasks, 'missing'), []);
});

test('sorting uses priority rank, dates, title and null due dates last in both orders', () => {
  for (const [ field, ascendingIds ] of [
    [ 'priority', [ 'b', 'd', 'c', 'a' ] ],
    [ 'title', [ 'b', 'c', 'd', 'a' ] ],
    [ 'createdAt', [ 'a', 'b', 'c', 'd' ] ],
    [ 'updatedAt', [ 'c', 'b', 'a', 'd' ] ]
  ]) {
    assert.deepEqual(taskIds(sortTasks(tasks, field, 'asc')), ascendingIds);
    assert.deepEqual(taskIds(sortTasks(tasks, field, 'desc')), [ ...ascendingIds ].reverse());
  }
  assert.deepEqual(taskIds(sortTasks(tasks, 'dueDate', 'asc')), [ 'b', 'c', 'd', 'a' ]);
  assert.deepEqual(taskIds(sortTasks(tasks, 'dueDate', 'desc')), [ 'c', 'b', 'd', 'a' ]);
  assert.deepEqual(taskIds(tasks), [ 'a', 'b', 'c', 'd' ]);
  assert.deepEqual(taskIds(sortTasks(tasks)), [ 'd', 'c', 'b', 'a' ]);
});

test('pagination returns exact metadata including empty and out of range pages', () => {
  assert.deepEqual(paginate(tasks, 2, 3), {
    data: [ tasks[3] ],
    pagination: {
      currentPage: 2,
      pageSize: 3,
      totalTasks: 4,
      totalPages: 2
    }
  });
  assert.deepEqual(paginate([], undefined, undefined), {
    data: [],
    pagination: {
      currentPage: 1,
      pageSize: 10,
      totalTasks: 0,
      totalPages: 1
    }
  });
  assert.deepEqual(paginate(tasks, 9, 2).data, []);
});

test('completedAt is set, preserved and cleared for every transition', () => {
  const now = '2026-12-01T00:00:00.000Z';
  for (const previous of [ null, 'pending', 'in_progress', 'cancelled' ]) {
    assert.equal(applyCompletedAt({
      status: 'completed',
      completedAt: null
    }, previous, now).completedAt, now);
  }
  assert.equal(applyCompletedAt({
    status: 'completed',
    completedAt: 'old'
  }, 'completed', now).completedAt, 'old');
  for (const status of [ 'pending', 'in_progress', 'cancelled' ]) {
    assert.equal(applyCompletedAt({
      status: status,
      completedAt: 'old'
    }, 'completed', now).completedAt, null);
  }
});
