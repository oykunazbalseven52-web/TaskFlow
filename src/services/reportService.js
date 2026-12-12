const { TASK_PRIORITIES, ACTIVE_STATUSES } = require('../config/constants');

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------- pure helpers (exported for unit tests) ----------

// Percentage rounded to 2 decimals; 0 when total is 0 (no division by zero).
function percentage(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 10000) / 100;
}

function countByStatus(tasks) {
  const counts = { pending: 0, in_progress: 0, completed: 0, cancelled: 0 };
  for (const task of tasks) counts[task.status] += 1;
  return counts;
}

// Overdue = has a due date in the past and is still active (not completed/cancelled).
function isOverdue(task, now = new Date()) {
  return Boolean(task.dueDate) && ACTIVE_STATUSES.includes(task.status) && Date.parse(task.dueDate) < now.getTime();
}

function buildSummary(tasks, now = new Date()) {
  const counts = countByStatus(tasks);
  return {
    totalTasks: tasks.length,
    completedTasks: counts.completed,
    pendingTasks: counts.pending,
    inProgressTasks: counts.in_progress,
    cancelledTasks: counts.cancelled,
    overdueTasks: tasks.filter((t) => isOverdue(t, now)).length,
    completionRate: percentage(counts.completed, tasks.length),
  };
}

function buildCompleted(tasks) {
  const completed = tasks.filter((t) => t.status === 'completed').length;
  return { completedTasks: completed, totalTasks: tasks.length, completionRate: percentage(completed, tasks.length) };
}

function buildPending(tasks) {
  const counts = countByStatus(tasks);
  const highPriority = tasks.filter(
    (t) => ACTIVE_STATUSES.includes(t.status) && (t.priority === 'high' || t.priority === 'urgent')
  );
  return {
    pendingTasks: counts.pending,
    inProgressTasks: counts.in_progress,
    highPriorityPendingCount: highPriority.length,
    highPriorityPendingTasks: highPriority,
  };
}

function buildPriority(tasks) {
  const distribution = {};
  for (const priority of TASK_PRIORITIES) {
    const count = tasks.filter((t) => t.priority === priority).length;
    distribution[priority] = { count, percentage: percentage(count, tasks.length) };
  }
  return { totalTasks: tasks.length, distribution };
}

function buildAssignees(tasks) {
  const groups = new Map(); // lower-case name -> { assignee, tasks }
  for (const task of tasks) {
    const key = task.assignee.toLowerCase();
    if (!groups.has(key)) groups.set(key, { assignee: task.assignee, tasks: [] });
    groups.get(key).tasks.push(task);
  }
  return [...groups.values()]
    .map(({ assignee, tasks: own }) => {
      const counts = countByStatus(own);
      return {
        assignee,
        totalTasks: own.length,
        completedTasks: counts.completed,
        pendingTasks: counts.pending,
        inProgressTasks: counts.in_progress,
        completionRate: percentage(counts.completed, own.length),
      };
    })
    .sort((a, b) => a.assignee.localeCompare(b.assignee));
}

function projectStats(projectId, projectName, own) {
  const counts = countByStatus(own);
  return {
    projectId,
    projectName,
    totalTasks: own.length,
    completedTasks: counts.completed,
    pendingTasks: counts.pending,
    inProgressTasks: counts.in_progress,
    completionPercentage: percentage(counts.completed, own.length),
  };
}

function buildProjects(tasks, projects) {
  const result = projects.map((p) => projectStats(p.id, p.name, tasks.filter((t) => t.projectId === p.id)));
  const unassigned = tasks.filter((t) => !t.projectId);
  if (unassigned.length > 0) result.push(projectStats(null, 'Unassigned', unassigned));
  return result;
}

function buildOverdue(tasks, now = new Date()) {
  const overdue = tasks
    .filter((t) => isOverdue(t, now))
    .sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate))
    .map((t) => ({ ...t, daysOverdue: Math.floor((now.getTime() - Date.parse(t.dueDate)) / DAY_MS) }));
  return { count: overdue.length, tasks: overdue };
}

// ---------- service ----------

function createReportService(storage) {
  const readTasks = () => storage.readCollection('tasks');

  return {
    summary: async () => buildSummary(await readTasks()),
    completed: async () => buildCompleted(await readTasks()),
    pending: async () => buildPending(await readTasks()),
    priority: async () => buildPriority(await readTasks()),
    assignees: async () => buildAssignees(await readTasks()),
    projects: async () => buildProjects(await readTasks(), await storage.readCollection('projects')),
    overdue: async () => buildOverdue(await readTasks()),
  };
}

module.exports = {
  createReportService,
  percentage,
  isOverdue,
  buildSummary,
  buildCompleted,
  buildPending,
  buildPriority,
  buildAssignees,
  buildProjects,
  buildOverdue,
};
