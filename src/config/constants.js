// Allowed values shared by validation, services and reports.
const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'];
const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const PRIORITY_RANK = { low: 1, medium: 2, high: 3, urgent: 4 };
const PROJECT_STATUSES = ['active', 'on_hold', 'completed', 'archived'];

// Tasks that are still "open" (not finished and not cancelled).
const ACTIVE_STATUSES = ['pending', 'in_progress'];

const TASK_SORT_FIELDS = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'title'];
const SORT_ORDERS = ['asc', 'desc'];

const PAGINATION = { defaultPage: 1, defaultLimit: 10, maxLimit: 100 };

module.exports = {
  TASK_STATUSES,
  TASK_PRIORITIES,
  PRIORITY_RANK,
  PROJECT_STATUSES,
  ACTIVE_STATUSES,
  TASK_SORT_FIELDS,
  SORT_ORDERS,
  PAGINATION,
};
