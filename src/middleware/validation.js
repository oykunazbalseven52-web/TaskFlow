const AppError = require('../utils/AppError');
const {
  TASK_STATUSES,
  TASK_PRIORITIES,
  PROJECT_STATUSES,
  TASK_SORT_FIELDS,
  SORT_ORDERS,
  PAGINATION,
} = require('../config/constants');

const IMMUTABLE_FIELDS = ['id', 'createdAt', 'updatedAt', 'completedAt'];

// ---------- small reusable checks (each returns an error message or null) ----------

function checkString(value, field, { required = false, min = 0, max = Infinity } = {}) {
  if (value === undefined) return required ? `${field} is required.` : null;
  if (typeof value !== 'string') return `${field} must be a string.`;
  const length = value.trim().length;
  if (required && length === 0) return `${field} cannot be empty.`;
  if (length < min) return `${field} must be at least ${min} characters.`;
  if (length > max) return `${field} must be at most ${max} characters.`;
  return null;
}

function checkEnum(value, field, allowed) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !allowed.includes(value)) {
    return `${field} must be one of: ${allowed.join(', ')}.`;
  }
  return null;
}

function checkDate(value, field) {
  if (value === undefined || value === null) return null;
  // Accept "YYYY-MM-DD" or a full ISO 8601 date-time.
  const isoPattern = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
  if (typeof value !== 'string' || !isoPattern.test(value) || Number.isNaN(Date.parse(value))) {
    return `${field} must be a valid ISO 8601 date (e.g. 2027-01-31) or null.`;
  }
  // Reject impossible dates such as 2027-02-31 (Date.parse rolls them over).
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    return `${field} is not a real calendar date.`;
  }
  return null;
}

function checkNullableId(value, field) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim() === '') return `${field} must be a non-empty string or null.`;
  return null;
}

// Collects messages into [{ field, message }] and throws a 400 if any exist.
function throwIfErrors(errors) {
  const details = Object.entries(errors)
    .filter(([, message]) => message)
    .map(([field, message]) => ({ field, message }));
  if (details.length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Validation failed.', details);
  }
}

function checkBodyIsObject(req) {
  const body = req.body;
  if (!req.is('application/json')) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be JSON.', [
      { field: 'body', message: 'Send a JSON body with the header "Content-Type: application/json".' },
    ]);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.', [
      { field: 'body', message: 'Request body must be a JSON object.' },
    ]);
  }
}

function checkAllowedFields(body, allowedFields) {
  const errors = {};
  for (const key of Object.keys(body)) {
    if (IMMUTABLE_FIELDS.includes(key)) errors[key] = `${key} cannot be set or changed.`;
    else if (!allowedFields.includes(key)) errors[key] = `${key} is not an allowed field.`;
  }
  return errors;
}

// Wraps a validator function as Express middleware.
function asMiddleware(validate) {
  return (req, res, next) => {
    try {
      validate(req);
      next();
    } catch (err) {
      next(err);
    }
  };
}

// ---------- task body ----------

const TASK_FIELDS = ['title', 'description', 'status', 'priority', 'assignee', 'projectId', 'dueDate'];

function taskFieldErrors(body, isCreate) {
  return {
    title: checkString(body.title, 'title', { required: isCreate, min: 3, max: 100 }),
    description: checkString(body.description, 'description', { max: 1000 }),
    status: checkEnum(body.status, 'status', TASK_STATUSES),
    priority: checkEnum(body.priority, 'priority', TASK_PRIORITIES),
    assignee: checkString(body.assignee, 'assignee', { required: isCreate, min: 2, max: 50 }),
    projectId: checkNullableId(body.projectId, 'projectId'),
    dueDate: checkDate(body.dueDate, 'dueDate'),
  };
}

const validateTaskCreate = asMiddleware((req) => {
  checkBodyIsObject(req);
  throwIfErrors({ ...checkAllowedFields(req.body, TASK_FIELDS), ...taskFieldErrors(req.body, true) });
});

const validateTaskUpdate = asMiddleware((req) => {
  checkBodyIsObject(req);
  const errors = { ...checkAllowedFields(req.body, TASK_FIELDS), ...taskFieldErrors(req.body, false) };
  if (Object.keys(req.body).length === 0) errors.body = 'At least one field must be provided.';
  // On update, a present title/assignee must not be empty.
  for (const field of ['title', 'assignee']) {
    if (typeof req.body[field] === 'string' && req.body[field].trim() === '') {
      errors[field] = `${field} cannot be empty.`;
    }
  }
  throwIfErrors(errors);
});

// ---------- project body ----------

const PROJECT_FIELDS = ['name', 'description', 'status'];

function projectFieldErrors(body, isCreate) {
  return {
    name: checkString(body.name, 'name', { required: isCreate, min: 3, max: 100 }),
    description: checkString(body.description, 'description', { max: 1000 }),
    status: checkEnum(body.status, 'status', PROJECT_STATUSES),
  };
}

const validateProjectCreate = asMiddleware((req) => {
  checkBodyIsObject(req);
  throwIfErrors({ ...checkAllowedFields(req.body, PROJECT_FIELDS), ...projectFieldErrors(req.body, true) });
});

const validateProjectUpdate = asMiddleware((req) => {
  checkBodyIsObject(req);
  const errors = { ...checkAllowedFields(req.body, PROJECT_FIELDS), ...projectFieldErrors(req.body, false) };
  if (Object.keys(req.body).length === 0) errors.body = 'At least one field must be provided.';
  if (typeof req.body.name === 'string' && req.body.name.trim() === '') errors.name = 'name cannot be empty.';
  throwIfErrors(errors);
});

// ---------- query strings ----------

function checkPositiveInt(value, field, max) {
  if (value === undefined) return null;
  if (!/^\d+$/.test(value) || Number(value) < 1) return `${field} must be a positive integer.`;
  if (max && Number(value) > max) return `${field} must be at most ${max}.`;
  return null;
}

function validateQuery(query, allowedParams, extraErrors = {}) {
  const errors = {};
  for (const [key, value] of Object.entries(query)) {
    if (!allowedParams.includes(key)) errors[key] = `Unknown query parameter "${key}".`;
    else if (typeof value !== 'string') errors[key] = `${key} must be given only once.`;
  }
  if (Object.keys(errors).length === 0) {
    Object.assign(errors, {
      page: checkPositiveInt(query.page, 'page'),
      limit: checkPositiveInt(query.limit, 'limit', PAGINATION.maxLimit),
      sort: checkEnum(query.sort, 'sort', TASK_SORT_FIELDS),
      order: checkEnum(query.order, 'order', SORT_ORDERS),
      ...extraErrors,
    });
  }
  const details = Object.entries(errors)
    .filter(([, message]) => message)
    .map(([field, message]) => ({ field, message }));
  if (details.length > 0) {
    throw new AppError(400, 'INVALID_QUERY', 'Invalid query parameters.', details);
  }
}

const LIST_PARAMS = ['page', 'limit', 'sort', 'order'];

const validateTaskQuery = asMiddleware((req) => {
  const q = req.query;
  validateQuery(q, ['status', 'priority', 'projectId', 'assignee', ...LIST_PARAMS], {
    status: checkEnum(q.status, 'status', TASK_STATUSES),
    priority: checkEnum(q.priority, 'priority', TASK_PRIORITIES),
    projectId: typeof q.projectId === 'string' && q.projectId.trim() === '' ? 'projectId cannot be empty.' : null,
    assignee: typeof q.assignee === 'string' && q.assignee.trim() === '' ? 'assignee cannot be empty.' : null,
  });
});

// Sub-lists (/tasks/assignee/:name, /projects/:id/tasks) accept the same
// filters as GET /tasks, except the one already fixed by the URL.
function validateSubListQuery(excludedParam) {
  return asMiddleware((req) => {
    const q = req.query;
    const filters = ['status', 'priority', 'projectId', 'assignee'].filter((f) => f !== excludedParam);
    validateQuery(q, [...filters, ...LIST_PARAMS], {
      status: checkEnum(q.status, 'status', TASK_STATUSES),
      priority: checkEnum(q.priority, 'priority', TASK_PRIORITIES),
    });
  });
}

const validateSearchQuery = asMiddleware((req) => {
  const q = req.query;
  validateQuery(q, ['keyword', ...LIST_PARAMS], {
    keyword: checkString(q.keyword, 'keyword', { required: true, min: 1, max: 100 }),
  });
});


module.exports = {
  validateTaskCreate,
  validateTaskUpdate,
  validateProjectCreate,
  validateProjectUpdate,
  validateTaskQuery,
  validateSearchQuery,
  validateSubListQuery,
};
