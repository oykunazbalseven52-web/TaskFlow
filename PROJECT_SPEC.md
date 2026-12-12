# TaskFlow – Project Specification

> Version: 1.0 (Phase 0 – Planning)
> Status: Draft, awaiting approval
> This document is the single source of truth for scope, design and delivery of TaskFlow v1.

---

## 1. Project Overview

TaskFlow is a backend-only REST API for project and task management. It lets software teams create tasks, assign them to employees, track status and priority, group tasks under projects, and produce statistical reports.

- **Type:** REST API (no frontend)
- **Runtime:** Node.js + Express.js
- **Storage:** JSON files on disk (`data/tasks.json`, `data/projects.json`) via `fs/promises`
- **Clients:** Postman, curl, any HTTP client
- **Out of scope for v1:** authentication/authorization, external databases, frontend, payments

TaskFlow is an educational, portfolio-grade project. It is **not** a secure production system and must not be used with real company data.

---

## 2. Project Objectives

1. Provide complete, correct CRUD for tasks (5 core endpoints).
2. Enforce data integrity through validation (status, priority, dates, project references).
3. Persist data reliably across restarts with safe, serialized, atomic file writes.
4. Support filtering, keyword search, pagination and sorting (including semantic priority sort).
5. Provide a simple Project module with relationship integrity.
6. Provide dynamic reporting and analytics computed from real records.
7. Apply clean, modular architecture (routes → controllers → services → storage).
8. Return consistent JSON responses and centralized error handling.
9. Ship automated tests (`node:test`), a Postman collection and full documentation.
10. Keep code readable and explainable by a software engineering student.

---

## 3. Functional Requirements

### 3.1 Tasks
| ID | Requirement |
|---|---|
| FR-01 | Create a task with validated input; server generates `id`, `createdAt`, `updatedAt`. |
| FR-02 | List all tasks with total count; empty list returns `[]`. |
| FR-03 | Get a single task by ID; 404 if not found. |
| FR-04 | Update a task; `id`, `createdAt`, `updatedAt`, `completedAt` cannot be set by the client. |
| FR-05 | Delete a task by ID; 404 if not found. |
| FR-06 | When status becomes `completed`, set `completedAt` automatically. |
| FR-07 | When status leaves `completed`, clear `completedAt` (set to `null`). |
| FR-08 | Reject invalid `status` / `priority` values. |
| FR-09 | Reject `projectId` that does not reference an existing project. |

### 3.2 Filtering, Searching, Pagination, Sorting
| ID | Requirement |
|---|---|
| FR-10 | Filter by `status`, `priority`, `projectId`, `assignee` via query string. |
| FR-11 | `GET /tasks/search?keyword=` – case-insensitive search on title and description. |
| FR-12 | `GET /tasks/assignee/:name` – tasks for one employee (case-insensitive). |
| FR-13 | Pagination with `page` and `limit`; response includes pagination metadata. |
| FR-14 | Sort by `createdAt`, `updatedAt`, `dueDate`, `priority`, `title`; `order=asc|desc`. |
| FR-15 | Priority sorting uses rank order `low < medium < high < urgent`, not alphabetical. |
| FR-16 | All filters combinable; invalid query parameters return 400. |

### 3.3 Projects
| ID | Requirement |
|---|---|
| FR-17 | Project CRUD (`POST/GET/GET:id/PUT/DELETE`). |
| FR-18 | `GET /projects/:id/tasks` – list tasks of a project. |
| FR-19 | Deleting a project with active tasks (`pending` / `in_progress`) returns 409 Conflict. |
| FR-20 | Deleting a project with only finished tasks is allowed; those tasks get `projectId = null`. |

### 3.4 Reports
| ID | Requirement |
|---|---|
| FR-21 | `/reports/completed`, `/reports/pending`, `/reports/summary`, `/reports/priority`, `/reports/assignees`, `/reports/projects`, `/reports/overdue`. |
| FR-22 | All statistics computed dynamically; no hardcoded values. |
| FR-23 | Empty datasets return zeros, never `NaN` / division errors. |

### 3.5 System
| ID | Requirement |
|---|---|
| FR-24 | `GET /health` returns status, uptime and timestamp. |
| FR-25 | Unknown endpoints return standard 404 JSON response. |
| FR-26 | Every request is logged (timestamp, method, path, status, response time). |
| FR-27 | Separate seed script loads demo data without overwriting existing data unless `--force`. |

---

## 4. Non-functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Reliability | Data survives restarts. Writes are serialized through a queue and written atomically (temp file + rename). |
| NFR-02 | Data safety | Corrupted JSON is **never** silently reset; the app raises a clear error and leaves the file untouched. Missing files are created as `[]`. |
| NFR-03 | Consistency | Every response uses the standard envelope (`success`, `message`, `data` / `error`). |
| NFR-04 | Security | `x-powered-by` disabled, body size limit (`100kb`), malformed JSON → 400, no stack traces in production, no request bodies in logs. |
| NFR-05 | Maintainability | Layered architecture, single responsibility per file, small functions, English names/comments. |
| NFR-06 | Simplicity | Only one runtime dependency: `express`. No ORM, no DI container, no class hierarchies. |
| NFR-07 | Configurability | `PORT`, `NODE_ENV`, `DATA_DIR`, `LOG_TO_FILE` via environment variables with safe defaults. |
| NFR-08 | Testability | `createApp()` factory allows tests to use temporary data directories. Tests never touch `data/`. |
| NFR-09 | Performance | Adequate for demo scale (hundreds–low thousands of tasks). Full file read per request is acceptable. |
| NFR-10 | Portability | Runs on Node.js ≥ 20 (needs `node:test`, `--watch`, `--env-file`, `crypto.randomUUID`). |
| NFR-11 | Honesty | Untested features are not reported as working; screenshots are real or explicitly missing. |

---

## 5. Technology Stack

| Area | Choice | Reason |
|---|---|---|
| Runtime | Node.js ≥ 20 LTS | Built-in `node:test`, `--watch`, `--env-file`, `fs/promises`, `crypto.randomUUID`. |
| Framework | Express.js 4.x | Minimal, well-known, required by brief. |
| Language | JavaScript (CommonJS) | Simple for students; no build step. |
| Storage | JSON files + `fs/promises` | Required by brief; zero external services. |
| IDs | `crypto.randomUUID()` | Built-in, collision-safe. |
| Testing | `node:test` + `node:assert` + built-in `fetch` | No extra test dependencies. |
| Manual testing | Postman (collection v2.1) | Required by brief. |
| Dev reload | `node --watch` | No `nodemon` needed. |
| Env loading | `node --env-file-if-exists=.env` / `process.env` | No `dotenv` needed. |
| VCS | Git + GitHub | Push only with explicit approval. |

**Dependencies:** `express` (runtime). **Dev dependencies:** none planned.

---

## 6. System Architecture

### 6.1 Layered design

```text
HTTP request
   │
   ▼
app.js ── global middleware: logger → express.json(limit) → routes
   │
   ▼
routes/        maps URL + method → validation middleware → controller
   │
   ▼
controllers/   reads req (params/query/body), calls service, sends response via utils/response
   │
   ▼
services/      business rules (completedAt logic, filters, sorting, reports, integrity checks)
   │
   ▼
utils/storage  read/write JSON files, write queue, atomic writes
   │
   ▼
data/*.json
   
Errors at any layer → next(err) → middleware/errorHandler → standard JSON error
Unmatched routes → middleware/notFound → 404
```

### 6.2 Responsibilities

| Layer | Knows about HTTP? | Knows about files? | Responsibility |
|---|---|---|---|
| Routes | Yes | No | URL mapping, route order, attaching validators |
| Middleware | Yes | No | Logging, validation, 404, error formatting |
| Controllers | Yes | No | Translate HTTP ↔ service calls, choose status code |
| Services | No | No | Business logic; throw `AppError` on rule violations |
| Storage | No | Yes | Safe persistence |

### 6.3 Error model

A small `AppError` class (`utils/AppError.js`) carries `statusCode`, `code`, `message`, optional `details`. Services and validators throw it; the error handler formats it. Unknown errors become 500 `INTERNAL_ERROR`.

### 6.4 App factory

`app.js` exports `createApp(options)` so tests can build an app with a temporary `dataDir`. `server.js` only reads config and calls `listen`.

---

## 7. Data Models

### 7.1 Task

| Field | Type | Required on create | Client-writable | Rules |
|---|---|---|---|---|
| `id` | string (UUID) | — | No | Generated by server |
| `title` | string | **Yes** | Yes | Trimmed, 3–100 chars |
| `description` | string | No (default `""`) | Yes | Max 1000 chars |
| `status` | string | No (default `pending`) | Yes | `pending` \| `in_progress` \| `completed` \| `cancelled` |
| `priority` | string | No (default `medium`) | Yes | `low` \| `medium` \| `high` \| `urgent` |
| `assignee` | string | **Yes** | Yes | Trimmed, 2–50 chars |
| `projectId` | string \| null | No (default `null`) | Yes | Must reference existing project |
| `dueDate` | ISO 8601 string \| null | No (default `null`) | Yes | Valid date (`YYYY-MM-DD` or full ISO) |
| `createdAt` | ISO 8601 string | — | No | Set on create |
| `updatedAt` | ISO 8601 string | — | No | Set on create and every update |
| `completedAt` | ISO 8601 string \| null | — | No | Managed by status transitions |

Dates are stored as ISO 8601 strings (JSON has no Date type).

**completedAt rules**
- status → `completed` (from any other): `completedAt = now`
- status `completed` → anything else: `completedAt = null`
- status unchanged: `completedAt` unchanged
- Created directly as `completed`: `completedAt = createdAt`

Example:
```json
{
  "id": "3f9c2a1e-8b4d-4c2e-9f1a-2b7d6e5c4a10",
  "title": "Develop authentication module",
  "description": "Implement API authentication logic.",
  "status": "pending",
  "priority": "high",
  "assignee": "Alex",
  "projectId": null,
  "dueDate": "2027-01-15T00:00:00.000Z",
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z",
  "completedAt": null
}
```

### 7.2 Project

| Field | Type | Required on create | Client-writable | Rules |
|---|---|---|---|---|
| `id` | string (UUID) | — | No | Generated |
| `name` | string | **Yes** | Yes | Trimmed, 3–100 chars, unique (case-insensitive) → 409 on duplicate |
| `description` | string | No (default `""`) | Yes | Max 1000 chars |
| `status` | string | No (default `active`) | Yes | `active` \| `on_hold` \| `completed` \| `archived` |
| `createdAt` | ISO string | — | No | |
| `updatedAt` | ISO string | — | No | |

### 7.3 Relationship

`Task.projectId → Project.id` (many-to-one, optional). Integrity enforced in services:
- Create/update task with unknown `projectId` → 400 `INVALID_PROJECT_ID`.
- Delete project with active tasks → 409 `PROJECT_HAS_ACTIVE_TASKS`.

### 7.4 Constants

Defined once in `src/config/constants.js`:
```js
TASK_STATUSES   = ['pending', 'in_progress', 'completed', 'cancelled']
TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent']
PRIORITY_RANK   = { low: 1, medium: 2, high: 3, urgent: 4 }
PROJECT_STATUSES = ['active', 'on_hold', 'completed', 'archived']
ACTIVE_STATUSES = ['pending', 'in_progress']
```

---

## 8. API Endpoint Specifications

### 8.1 Endpoint list (24 endpoints)

| # | Method | URL | Description | Success |
|---|---|---|---|---|
| 1 | GET | `/health` | Health check | 200 |
| 2 | POST | `/tasks` | Create task | 201 |
| 3 | GET | `/tasks` | List tasks (filters, sort, pagination) | 200 |
| 4 | GET | `/tasks/search` | Keyword search | 200 |
| 5 | GET | `/tasks/assignee/:assignee` | Tasks by assignee | 200 |
| 6 | GET | `/tasks/:id` | Get task | 200 |
| 7 | PUT | `/tasks/:id` | Update task (partial allowed) | 200 |
| 8 | DELETE | `/tasks/:id` | Delete task | 200 |
| 9 | POST | `/projects` | Create project | 201 |
| 10 | GET | `/projects` | List projects | 200 |
| 11 | GET | `/projects/:id` | Get project | 200 |
| 12 | PUT | `/projects/:id` | Update project | 200 |
| 13 | DELETE | `/projects/:id` | Delete project | 200 / 409 |
| 14 | GET | `/projects/:id/tasks` | Tasks of a project | 200 |
| 15 | GET | `/reports/summary` | System summary | 200 |
| 16 | GET | `/reports/completed` | Completed stats | 200 |
| 17 | GET | `/reports/pending` | Pending / in-progress stats | 200 |
| 18 | GET | `/reports/priority` | Priority distribution | 200 |
| 19 | GET | `/reports/assignees` | Per-assignee stats | 200 |
| 20 | GET | `/reports/projects` | Per-project stats | 200 |
| 21 | GET | `/reports/overdue` | Overdue task list | 200 |
| — | ANY | `*` (unknown) | Standard 404 | 404 |

Core (mandatory) endpoints: #2, #3, #6, #7, #8. Total: **21 endpoints** (including `/health`) plus 1 catch-all 404 handler.

**PUT semantics:** `PUT /tasks/:id` accepts a partial body (only provided fields change). This keeps Postman testing simple; documented explicitly. At least one updatable field must be present.

### 8.2 Route order (important)

```js
router.get('/search', ...)            // before /:id
router.get('/assignee/:assignee', ...) // before /:id
router.get('/:id', ...)
```

### 8.3 Query parameters for `GET /tasks`

| Param | Type | Validation | Default |
|---|---|---|---|
| `status` | enum | one of TASK_STATUSES | — |
| `priority` | enum | one of TASK_PRIORITIES | — |
| `projectId` | string | non-empty | — |
| `assignee` | string | non-empty, case-insensitive match | — |
| `page` | int | ≥ 1 | 1 |
| `limit` | int | 1–100 | 10 |
| `sort` | enum | `createdAt`, `updatedAt`, `dueDate`, `priority`, `title` | `createdAt` |
| `order` | enum | `asc`, `desc` | `desc` |

Unknown query parameters → 400 `INVALID_QUERY`. Tasks with `dueDate = null` always sort last.

`/tasks/search` requires `keyword` (1–100 chars) and also accepts `page`, `limit`, `sort`, `order`.

### 8.4 Response formats

**Single resource**
```json
{ "success": true, "message": "Task created successfully.", "data": { } }
```

**List**
```json
{
  "success": true,
  "message": "Tasks retrieved successfully.",
  "data": [ ],
  "pagination": { "currentPage": 1, "pageSize": 10, "totalTasks": 27, "totalPages": 3 }
}
```

**Error**
```json
{ "success": false, "message": "Task not found.", "error": { "code": "TASK_NOT_FOUND" } }
```

**Validation error**
```json
{
  "success": false,
  "message": "Validation failed.",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [
      { "field": "priority", "message": "priority must be one of: low, medium, high, urgent." }
    ]
  }
}
```

**Delete**
```json
{ "success": true, "message": "Task deleted successfully.", "data": { "id": "..." } }
```

### 8.5 Error codes

| HTTP | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body fields |
| 400 | `INVALID_QUERY` | Invalid query parameters |
| 400 | `INVALID_JSON` | Malformed JSON body |
| 400 | `INVALID_PROJECT_ID` | `projectId` refers to no project |
| 404 | `TASK_NOT_FOUND` | Unknown task ID |
| 404 | `PROJECT_NOT_FOUND` | Unknown project ID |
| 404 | `ROUTE_NOT_FOUND` | Unknown endpoint |
| 409 | `PROJECT_HAS_ACTIVE_TASKS` | Delete project with active tasks |
| 409 | `PROJECT_NAME_EXISTS` | Duplicate project name |
| 413 | `PAYLOAD_TOO_LARGE` | Body exceeds limit |
| 500 | `INTERNAL_ERROR` | Unexpected error |
| 500 | `DATA_FILE_CORRUPTED` | JSON file cannot be parsed |

(413 is added on top of the listed codes because Express raises it for oversized bodies.)

Full per-endpoint details (path params, body, examples) will be written in `docs/API_DOCUMENTATION.md` in Phase 7.

---

## 9. Middleware Strategy

| Order | Middleware | File | Purpose |
|---|---|---|---|
| 1 | `app.disable('x-powered-by')` | app.js | Hide server info |
| 2 | Logger | `middleware/logger.js` | Log every request on `res.on('finish')` |
| 3 | `express.json({ limit: '100kb' })` | app.js | Parse body with size limit |
| 4 | Routers | `routes/*` | Endpoints (+ per-route validators) |
| 5 | Not Found | `middleware/notFound.js` | 404 for unmatched routes |
| 6 | Error Handler | `middleware/errorHandler.js` | Single error formatter |

### 9.1 Logger
- Format: `[ISO timestamp] METHOD originalUrl STATUS - Xms`
- Timing via `process.hrtime.bigint()`.
- Output: console always; file `logs/app.log` when `LOG_TO_FILE=true` (append, non-blocking).
- Never logs body, headers or query secrets. Disabled in tests via option to keep output clean (but a dedicated test verifies its output).

### 9.2 Validation
`middleware/validation.js` exports small, explicit functions (no schema library):
- `validateTaskCreate`, `validateTaskUpdate`
- `validateProjectCreate`, `validateProjectUpdate`
- `validateTaskQuery`, `validateSearchQuery`

Rules: type checks, required fields, enums, date parsing, length limits, unknown fields rejected, immutable fields (`id`, `createdAt`, `updatedAt`, `completedAt`) rejected with clear messages. All errors collected into one `details` array.
`projectId` existence is checked in the service layer (needs data access) and returns 400 `INVALID_PROJECT_ID`.

### 9.3 Error handler
- Handles `AppError`, Express JSON `SyntaxError` (`INVALID_JSON`), `entity.too.large` (413), and unknown errors.
- In `development`, includes `stack` in the error object; in `production`, never exposes stack or file paths.
- Logs unexpected 500 errors to console.

---

## 10. Data Persistence Strategy

### 10.1 Storage module (`utils/storage.js`)
```text
createStorage(dataDir) → { readCollection(name), writeCollection(name, items), updateCollection(name, fn) }
```
- **Initialization:** create `dataDir` if missing; create `<name>.json` with `[]` if missing.
- **Read:** `fs.readFile` → `JSON.parse`. Parse failure → throw `AppError(500, DATA_FILE_CORRUPTED)`; file is **not** modified. Non-array content → same error.
- **Atomic write:** write to `<name>.json.<pid>.<random>.tmp` → `fs.rename` over the target (atomic on same filesystem).
- **Write queue:** a per-file promise chain. `updateCollection(name, fn)` runs *read → modify → write* inside the queue, so concurrent requests cannot overwrite each other (no lost updates).
- All errors propagate to services → controllers → `next(err)` → error handler.

### 10.2 Why read-modify-write inside the queue
Simply queuing writes is not enough: two requests could read the same old array, then each write its own version → one update lost. Running the whole mutation inside the queue prevents this. A test will fire 50 parallel `POST /tasks` and assert 50 tasks exist.

### 10.3 Seed script (`scripts/seed.js`)
- Creates **4 projects**, **≥ 27 tasks**, **5 assignees** (e.g. Alex, Maria, John, Elif, Kenji).
- Mixed statuses, priorities, due dates (past, near, future, null), some overdue, some completed with `completedAt`.
- Dates generated relative to "now" so overdue data stays meaningful.
- **Safety:** if data files already contain records, the script exits without changes and prints a message. `npm run seed -- --force` overwrites (with a timestamped backup in `data/backups/`).

### 10.4 Git
`data/*.json` shipped as empty `[]` arrays; user data and `data/backups/` and `logs/` ignored.

---

## 11. Filtering and Searching Strategy

Pipeline in `taskService.listTasks(query)` (pure functions, easy to unit test):

```text
all tasks
  → filter (status, priority, projectId, assignee)   AND logic
  → search (keyword, only for /tasks/search)          title + description, case-insensitive includes
  → sort   (field + order; priority by PRIORITY_RANK; null dueDate last; stable tie-break by createdAt)
  → paginate (slice; totalPages = max(1, ceil(total / limit)))
```

- Page beyond last page → empty `data` array with correct metadata (not an error).
- `GET /tasks` without `page`/`limit` still paginates with defaults (page 1, limit 10) and always returns metadata. `totalTasks` = count after filtering (this is the "total task count" required by FR-02).
- Assignee matching is case-insensitive and trimmed (`/tasks/assignee/alex` matches `Alex`).
- Keyword is treated as a plain string (no regex) → no ReDoS risk.

---

## 12. Reporting and Analytics

All computed in `reportService.js` from a fresh read of tasks/projects. Helper `percentage(part, total)` returns `0` when `total === 0`, rounded to 2 decimals.

**Overdue definition:** `dueDate < now` AND status not in (`completed`, `cancelled`).

| Endpoint | Output fields |
|---|---|
| `/reports/summary` | `totalTasks`, `completedTasks`, `pendingTasks`, `inProgressTasks`, `cancelledTasks`, `overdueTasks`, `completionRate` |
| `/reports/completed` | `completedTasks`, `totalTasks`, `completionRate` |
| `/reports/pending` | `pendingTasks`, `inProgressTasks`, `highPriorityPendingTasks` (count + list of pending/in-progress tasks with `high` or `urgent` priority) |
| `/reports/priority` | `{ low, medium, high, urgent }` counts + percentage of each |
| `/reports/assignees` | per assignee: `assignee`, `totalTasks`, `completedTasks`, `pendingTasks`, `inProgressTasks`, `completionRate` (sorted by name) |
| `/reports/projects` | per project: `projectId`, `projectName`, `totalTasks`, `completedTasks`, `pendingTasks`, `completionPercentage`; plus an "Unassigned" bucket for tasks without project |
| `/reports/overdue` | `count` + list of overdue tasks sorted by `dueDate` asc, each with `daysOverdue` |

**Completion rate decision:** `completed / total * 100`. Cancelled tasks count in the total (documented). This is simple and matches the brief literally.

---

## 13. Project Folder Structure

```text
TaskFlow/
├── src/
│   ├── config/
│   │   ├── config.js            # env-based config (PORT, NODE_ENV, DATA_DIR, LOG_TO_FILE)
│   │   └── constants.js         # statuses, priorities, ranks (added: avoids magic strings)
│   ├── controllers/
│   │   ├── taskController.js
│   │   ├── projectController.js
│   │   └── reportController.js
│   ├── routes/
│   │   ├── taskRoutes.js
│   │   ├── projectRoutes.js
│   │   └── reportRoutes.js
│   ├── services/
│   │   ├── taskService.js
│   │   ├── projectService.js
│   │   └── reportService.js
│   ├── middleware/
│   │   ├── logger.js
│   │   ├── validation.js
│   │   ├── notFound.js
│   │   └── errorHandler.js
│   ├── utils/
│   │   ├── storage.js
│   │   ├── response.js          # sendSuccess / sendError helpers
│   │   └── AppError.js          # added: custom error class
│   ├── app.js                   # createApp() factory
│   └── server.js                # entry point, listen
├── data/
│   ├── tasks.json
│   └── projects.json
├── scripts/
│   └── seed.js
├── tests/
│   ├── helpers.js               # temp data dir + test server setup
│   ├── storage.test.js
│   ├── taskService.test.js
│   ├── reportService.test.js
│   ├── tasks.api.test.js
│   ├── projects.api.test.js
│   ├── reports.api.test.js
│   └── system.api.test.js       # health, 404, invalid JSON, logger
├── postman/
│   └── TaskFlow.postman_collection.json
│   └── TaskFlow.postman_environment.json   # added: baseUrl variable
├── screenshots/
├── docs/
│   ├── PROJECT_OVERVIEW.md
│   ├── API_DOCUMENTATION.md
│   └── TEST_CASES.md
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── PROJECT_SPEC.md
└── README.md
```

Deviations from the brief: added `constants.js`, `AppError.js`, a Postman environment file, and split test files. Each has one clear responsibility.

---

## 14. Development Roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| **0 – Planning** | This spec | Spec approved by owner |
| **1 – Environment** | Check Node/npm, `npm init`, install Express, `config.js`, `app.js`, `server.js`, `/health`, `.gitignore`, `.env.example`, scripts | `npm start` runs; `GET /health` returns 200 (verified with curl) |
| **2 – Core Tasks** | `storage.js`, `AppError`, `response.js`, task service/controller/routes, 5 CRUD endpoints, completedAt logic | All 5 CRUD endpoints verified manually; persistence across restart verified |
| **3 – Middleware** | Logger, validation, notFound, errorHandler, invalid JSON, body limit | Error scenarios return correct codes and envelope |
| **4 – Advanced** | Filters, search, assignee route, pagination, sorting, query validation | Combined queries verified; route order verified |
| **5 – Projects & Reports** | Project CRUD, relationship checks, 7 report endpoints, seed script | Reports match hand-computed values on seed data |
| **6 – Testing** | `node:test` unit + integration tests, concurrency + persistence + logger tests, Postman collection | `npm test` passes (real output recorded) |
| **7 – Docs & Review** | README, PROJECT_OVERVIEW, API_DOCUMENTATION, TEST_CASES, screenshots (if possible), cleanup, Git preparation | Delivery checklist complete; no push without approval |

Each phase ends with a Turkish summary of done / not done / issues, and waits for approval where requested.

---

## 15. Testing Strategy

### 15.1 Automated (`npm test` → `node --test tests/`)
- **Isolation:** each test file creates a temp directory via `fs.mkdtemp(os.tmpdir())`, builds `createApp({ dataDir })`, listens on port `0`, and deletes the directory after. Real `data/` is never touched.
- **HTTP client:** Node built-in `fetch`.
- **Unit tests:** storage (missing file creation, corrupted file error without reset, atomic write, queue), filters/sort/pagination functions, completedAt transitions, report math including empty dataset.
- **Integration tests:** every endpoint, success + error paths.

### 15.2 Required scenarios
| Group | Cases |
|---|---|
| CRUD | Create, Get all, Get by ID, Update, Delete, GET after delete → 404 |
| Validation | Missing title/assignee, wrong types, invalid priority, invalid status, invalid date, unknown projectId, immutable field update, unknown field |
| Errors | Invalid task ID, unknown endpoint, malformed JSON, oversized body |
| Query | Empty list, search, status/priority/project filters, combined filters, pagination metadata, sorting incl. priority rank, invalid query params |
| Projects | CRUD, `/projects/:id/tasks`, delete with active tasks → 409, duplicate name → 409 |
| Reports | All 7 endpoints on known fixture data; empty dataset → zeros |
| Overdue | Past due & active → included; completed/cancelled → excluded |
| System | Logger line format, persistence after app re-creation, 50 concurrent creates → 50 records |

### 15.3 Manual (Postman)
Collection groups: Health Check, Task Management, Filtering & Searching, Project Management, Reports, Error Handling. Uses `{{baseUrl}}`, `{{taskId}}`, `{{projectId}}`; test scripts assert status codes and `success` flag and store created IDs.

### 15.4 Honesty rules
- Only tests actually executed are marked passed in `TEST_CASES.md`, with the real result.
- Postman screenshots: I cannot operate the Postman GUI reliably in this environment. If real screenshots cannot be taken, this is stated clearly and the owner takes them. No fabricated screenshots.

---

## 16. Documentation Requirements

| Document | Content |
|---|---|
| `README.md` | Title, description, features, stack, architecture, folder structure, installation, env config, running, endpoint table, example requests/responses, Postman usage, testing, screenshots, limitations, future improvements |
| `docs/PROJECT_OVERVIEW.md` | 1–2 pages: purpose, problem, scenario, solution, architecture, functionalities, technology choices, expected outcomes |
| `docs/API_DOCUMENTATION.md` | Per endpoint: method, URL, description, path params, query params, request body, response body, status codes, example usage |
| `docs/TEST_CASES.md` | Test ID, scenario, steps, expected result, actual result, status (Pass / Fail / Not run) |
| `PROJECT_SPEC.md` | This document; updated if scope changes with owner approval |

All documentation in English.

---

## 17. Delivery Checklist

- [ ] Server starts with `npm start`; `npm run dev` reloads on change
- [ ] `GET /health` works
- [ ] 5 core task CRUD endpoints work and persist
- [ ] completedAt auto-management works
- [ ] Logger prints every request in required format
- [ ] Validation rejects all listed invalid inputs with 400 + details
- [ ] Centralized error handler; no stack traces in production
- [ ] Unknown endpoint → 404 JSON; malformed JSON → 400
- [ ] `x-powered-by` disabled; body limit set
- [ ] Filtering, search, assignee route, pagination, sorting (priority rank) work and combine
- [ ] Route ordering correct (`/tasks/search` not captured by `/:id`)
- [ ] Project CRUD + `/projects/:id/tasks` + integrity rules
- [ ] 7 report endpoints computed dynamically; empty-data safe
- [ ] Atomic, queued writes; corrupted file never reset
- [ ] Seed script: ≥25 tasks, 5 assignees, 4 projects; does not overwrite without `--force`
- [ ] `npm test` passes using temp data only
- [ ] Postman collection + environment exported
- [ ] Postman screenshots (real) or explicit note that they are missing
- [ ] README, PROJECT_OVERVIEW, API_DOCUMENTATION, TEST_CASES complete
- [ ] `.gitignore` excludes `node_modules`, `.env`, `logs/`, backups
- [ ] Git repository initialized and ready; **no push without approval**

---

## 18. Definition of Done

The project is done when:

1. The Node.js/Express server runs without errors.
2. All five core CRUD endpoints work completely and correctly.
3. Routing is organized and ordered correctly.
4. The logger records every HTTP request.
5. Validation and error handling work as specified.
6. JSON data is persisted and survives restarts.
7. Search and filtering work.
8. Pagination and sorting work.
9. The Project Management module works.
10. Reports are calculated from real records.
11. The Postman collection is prepared.
12. Core CRUD tests were actually executed and passed.
13. Test results are verified and documented truthfully.
14. README and API documentation are complete.
15. The project overview document is prepared.
16. Source code is clean and readable.
17. The repository is ready to be shared on GitHub.
