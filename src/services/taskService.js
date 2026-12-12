const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { PRIORITY_RANK, PAGINATION } = require('../config/constants');

const COLLECTION = 'tasks';

// ---------- pure helpers (exported for unit tests) ----------

// A date-only value ("2027-01-31") means "by the end of that day" (UTC).
function toIsoDate(value) {
  if (value === null || value === undefined) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T23:59:59.999Z`;
  return new Date(value).toISOString();
}

function filterTasks(tasks, { status, priority, projectId, assignee } = {}) {
  const assigneeLower = assignee && assignee.trim().toLowerCase();
  return tasks.filter(
    (task) =>
      (!status || task.status === status) &&
      (!priority || task.priority === priority) &&
      (!projectId || task.projectId === projectId) &&
      (!assigneeLower || task.assignee.toLowerCase() === assigneeLower)
  );
}

function searchTasks(tasks, keyword) {
  const needle = keyword.trim().toLowerCase();
  return tasks.filter(
    (task) => task.title.toLowerCase().includes(needle) || task.description.toLowerCase().includes(needle)
  );
}

// Returns a comparable value for a field; null means "no value" (sorted last).
function sortValue(task, field) {
  if (field === 'priority') return PRIORITY_RANK[task.priority];
  if (field === 'title') return task.title.toLowerCase();
  return task[field] ? Date.parse(task[field]) : null;
}

function sortTasks(tasks, sort = 'createdAt', order = 'desc') {
  const direction = order === 'asc' ? 1 : -1;
  return [...tasks].sort((a, b) => {
    const va = sortValue(a, sort);
    const vb = sortValue(b, sort);
    if (va === null && vb !== null) return 1; // nulls always last
    if (vb === null && va !== null) return -1;
    if (va !== vb && va !== null) return va < vb ? -direction : direction;
    // Stable tie-break: newest first.
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

function paginate(items, page, limit) {
  const currentPage = Number(page) || PAGINATION.defaultPage;
  const pageSize = Number(limit) || PAGINATION.defaultLimit;
  const totalTasks = items.length;
  const totalPages = Math.max(1, Math.ceil(totalTasks / pageSize));
  const start = (currentPage - 1) * pageSize;
  return {
    data: items.slice(start, start + pageSize),
    pagination: { currentPage, pageSize, totalTasks, totalPages },
  };
}

// Sets or clears completedAt when the status changes.
function applyCompletedAt(task, previousStatus, now) {
  if (task.status === 'completed' && previousStatus !== 'completed') task.completedAt = now;
  if (task.status !== 'completed') task.completedAt = null;
  return task;
}

// ---------- service ----------

function createTaskService(storage) {
  async function ensureProjectExists(projectId) {
    if (projectId === null || projectId === undefined) return;
    const projects = await storage.readCollection('projects');
    if (!projects.some((project) => project.id === projectId)) {
      throw new AppError(400, 'INVALID_PROJECT_ID', `Project with id "${projectId}" does not exist.`, [
        { field: 'projectId', message: 'projectId must reference an existing project.' },
      ]);
    }
  }

  function notFound(id) {
    return new AppError(404, 'TASK_NOT_FOUND', `Task with id "${id}" not found.`);
  }

  async function listTasks(query = {}) {
    const tasks = await storage.readCollection(COLLECTION);
    const filtered = filterTasks(tasks, query);
    return paginate(sortTasks(filtered, query.sort, query.order), query.page, query.limit);
  }

  async function search(query) {
    const tasks = await storage.readCollection(COLLECTION);
    const found = searchTasks(tasks, query.keyword);
    return paginate(sortTasks(found, query.sort, query.order), query.page, query.limit);
  }

  async function getTaskById(id) {
    const tasks = await storage.readCollection(COLLECTION);
    const task = tasks.find((t) => t.id === id);
    if (!task) throw notFound(id);
    return task;
  }

  async function createTask(input) {
    // Checked before entering the tasks queue to avoid waiting on two files at once.
    await ensureProjectExists(input.projectId);
    const now = new Date().toISOString();
    const task = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      description: (input.description || '').trim(),
      status: input.status || 'pending',
      priority: input.priority || 'medium',
      assignee: input.assignee.trim(),
      projectId: input.projectId ?? null,
      dueDate: toIsoDate(input.dueDate),
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    applyCompletedAt(task, null, now);
    return storage.updateCollection(COLLECTION, (tasks) => ({ items: [...tasks, task], result: task }));
  }

  async function updateTask(id, changes) {
    if (changes.projectId !== undefined) await ensureProjectExists(changes.projectId);
    return storage.updateCollection(COLLECTION, (tasks) => {
      const index = tasks.findIndex((t) => t.id === id);
      if (index === -1) throw notFound(id);

      const current = tasks[index];
      const now = new Date().toISOString();
      const updated = { ...current };
      for (const field of ['title', 'description', 'assignee']) {
        if (changes[field] !== undefined) updated[field] = changes[field].trim();
      }
      for (const field of ['status', 'priority', 'projectId']) {
        if (changes[field] !== undefined) updated[field] = changes[field];
      }
      if (changes.dueDate !== undefined) updated.dueDate = toIsoDate(changes.dueDate);
      updated.updatedAt = now;
      applyCompletedAt(updated, current.status, now);

      const items = [...tasks];
      items[index] = updated;
      return { items, result: updated };
    });
  }

  async function deleteTask(id) {
    return storage.updateCollection(COLLECTION, (tasks) => {
      if (!tasks.some((t) => t.id === id)) throw notFound(id);
      return { items: tasks.filter((t) => t.id !== id), result: { id } };
    });
  }

  return { listTasks, search, getTaskById, createTask, updateTask, deleteTask };
}

module.exports = {
  createTaskService,
  filterTasks,
  searchTasks,
  sortTasks,
  paginate,
  applyCompletedAt,
};
