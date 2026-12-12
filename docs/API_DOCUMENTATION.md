# API Documentation

Base URL used in examples: `http://localhost:4000`. Start with `PORT=4000 npm start`. There is no API prefix or authentication. Send JSON bodies with `Content-Type: application/json`. Examples are illustrative, not recorded executions; replace IDs with values returned by your server.

## Common responses

Success:

```json
{"success":true,"message":"Task retrieved successfully.","data":{}}
```

`data` is an object or array as specified below. Paginated task lists add a top-level `pagination` object:

```json
{"success":true,"message":"Tasks retrieved successfully.","data":[],"pagination":{"currentPage":1,"pageSize":10,"totalTasks":0,"totalPages":1}}
```

`totalTasks` counts matching tasks before pagination. Empty results still have `totalPages: 1`; a page beyond the last returns `[]` without an error.

Error:

```json
{"success":false,"message":"Validation failed.","error":{"code":"VALIDATION_ERROR","details":[{"field":"title","message":"title is required."}]}}
```

`details` is optional. `error.stack` is included only for 5xx responses when `NODE_ENV=development` (the default). All 4xx responses and all responses in other environments omit stacks. Examples omit this variable stack.

## Common error codes

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body, unknown/immutable fields, empty update, or missing/non-JSON Content-Type on task/project POST or PUT |
| 400 | `BAD_REQUEST` | Malformed URL encoding in path parameters or another Express client error |
| 400 | `INVALID_QUERY` | Invalid query on a validated list/search route |
| 400 | `INVALID_JSON` | JSON parser rejects the body (including malformed JSON) |
| 400 | `INVALID_PROJECT_ID` | Supplied task project reference does not exist |
| 404 | `TASK_NOT_FOUND` | Task ID does not match a stored task |
| 404 | `PROJECT_NOT_FOUND` | Project ID does not match a stored project |
| 404 | `ROUTE_NOT_FOUND` | No matching route/method |
| 409 | `PROJECT_NAME_EXISTS` | Project name duplicates another, case-insensitively |
| 409 | `PROJECT_HAS_ACTIVE_TASKS` | Project deletion blocked by pending/in-progress tasks |
| 413 | `PAYLOAD_TOO_LARGE` | JSON body exceeds `100kb` parser limit |
| 500 | `DATA_FILE_CORRUPTED` | Collection is invalid JSON or not a JSON array |
| 500 | `INTERNAL_ERROR` | Unexpected exception, such as a filesystem failure |

Every endpoint can encounter parser errors `400 INVALID_JSON`, `413 PAYLOAD_TOO_LARGE` if a JSON body is sent, and unexpected `500 INTERNAL_ERROR`. Endpoints that access storage can also return `500 DATA_FILE_CORRUPTED`. These common statuses apply in addition to the route-specific statuses listed for each endpoint below. An unmatched request returns `404 ROUTE_NOT_FOUND` with a message such as `Route GET /missing not found.`

## Shared input rules

### Path parameters

Malformed URL encoding in a path parameter (for example `/tasks/%E0%A4%A`) returns `400 BAD_REQUEST`. This describes path decoding; query strings use Express query parsing.

`:id` is a string matched exactly against stored IDs. Generated IDs are UUIDs, but routes do not validate UUID format; an unmatched string normally yields the resource's 404 code. `:assignee` is a URL-encoded string matched after trimming and without case sensitivity; it has no explicit length validation. It does not identify a user account.

### List query parameters (L)

| Parameter | Type and validation | Default |
|---|---|---|
| `page` | Decimal digits only, integer >=1; no explicit maximum | `1` |
| `limit` | Decimal digits only, integer 1–100 | `10` |
| `sort` | `createdAt`, `updatedAt`, `dueDate`, `priority`, `title` | `createdAt` |
| `order` | `asc` or `desc` | `desc` |

These parameters apply only where **L** is explicitly listed below. Unknown parameters and repeated/non-string values on validated routes are rejected with `INVALID_QUERY`. No safe-integer upper bound is enforced for `page`.

Priority ascending means `low < medium < high < urgent`. Title sorting ignores case; dates sort chronologically; null due dates always come last. Ties use newest `createdAt` first. Filters/search run before pagination.

Routes with **query: ignored** have no query validation or query-driven behavior; supplied parameters do not filter their results.

### Task body (T)

Task and project POST/PUT requests require `Content-Type: application/json`. A missing or non-JSON Content-Type returns `400 VALIDATION_ERROR`, with message `Request body must be JSON.` and a body-field detail: `Send a JSON body with the header "Content-Type: application/json".`

A JSON object is required. Only the following fields may be written. Length checks use trimmed string length; text fields are trimmed before storage. Null is allowed only for `projectId` and `dueDate`.

| Field | Type | Create requirement/default | Validation |
|---|---|---|---|
| `title` | string | Required | Trimmed length 3–100 |
| `description` | string | Optional, `""` | Trimmed length <=1000 |
| `status` | string | Optional, `pending` | `pending`, `in_progress`, `completed`, `cancelled` |
| `priority` | string | Optional, `medium` | `low`, `medium`, `high`, `urgent` |
| `assignee` | string | Required | Trimmed length 2–50 |
| `projectId` | string or null | Optional, null | Nonblank string referencing an existing project; ID itself is not trimmed |
| `dueDate` | string or null | Optional, null | Valid calendar date and parseable accepted date format; see below |

`dueDate` accepts `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm` with optional `:ss`, optional fractional seconds after seconds, and optional `Z` or `±HH:mm` timezone. Invalid calendar dates are rejected. Timezone-less date-times use Node's local timezone; explicit zones are preferable. Date-only input is stored as the end of that day in UTC: `2027-01-31` becomes `2027-01-31T23:59:59.999Z` on create and update. Date-time input is normalized to a UTC ISO string while preserving its instant. Past dates are permitted.

`id`, `createdAt`, `updatedAt`, and `completedAt` are server-managed and rejected in bodies; other unknown fields are rejected too. Updates accept a nonempty partial object and enforce the same rules on provided fields. `updatedAt` changes on every update. Entering `completed` sets `completedAt`; leaving completed clears it; staying completed preserves it. A task created completed has `completedAt=createdAt`.

### Project body (P)

A JSON object is required; only these fields are writable. Strings are trimmed, and null is not allowed.

| Field | Type | Create requirement/default | Validation |
|---|---|---|---|
| `name` | string | Required | Trimmed length 3–100; unique case-insensitively |
| `description` | string | Optional, `""` | Trimmed length <=1000 |
| `status` | string | Optional, `active` | `active`, `on_hold`, `completed`, `archived` |

Updates accept a nonempty partial object with the same field rules. Unknown fields and server-managed fields are rejected. Project objects include generated `id`, `createdAt`, and `updatedAt`; each update refreshes `updatedAt`. Project status does not automatically change task statuses or prevent task assignment.

## Endpoints

### 1. GET `/health` — Health check

Health check. Uptime is rounded process uptime in seconds; this endpoint does not read or verify data files.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply (no storage-corruption error for health).

Response example:

```json
{"success":true,"message":"TaskFlow API is running.","data":{"status":"ok","uptime":12,"timestamp":"2026-12-13T10:00:00.000Z"}}
```

```sh
curl 'http://localhost:4000/health'
```

### 2. POST `/tasks` — Create task

Create task.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** **T**: required `title` and `assignee`; optional `description`, `status`, `priority`, `projectId`, `dueDate`. See shared field types, defaults, and rules.
- **Status codes:** 201 success; 400 `VALIDATION_ERROR`; 400 `INVALID_PROJECT_ID`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Task created successfully.","data":{"id":"a4b70f31-1b68-4f4b-8542-cdeef8ee9081","title":"Review API docs","description":"","status":"pending","priority":"medium","assignee":"Alex","projectId":null,"dueDate":null,"createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z","completedAt":null}}
```

```sh
curl -X POST 'http://localhost:4000/tasks' \
  -H 'Content-Type: application/json' \
  -d '{"title":"Review API docs","assignee":"Alex"}'
```

### 3. GET `/tasks` — List tasks

List tasks.

- **Path parameters:** None.
- **Query parameters:** **L**, plus optional `status` (task status enum), `priority` (task priority enum), `projectId` (nonblank string, exact match), and `assignee` (nonblank string, trimmed case-insensitive exact match). No length maximum for the latter two; use each once. Filters combine with AND. A nonexistent project filter returns an empty list, not INVALID_PROJECT_ID.
- **Request body:** None.
- **Status codes:** 200 success; 400 `INVALID_QUERY`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Tasks retrieved successfully.","data":[],"pagination":{"currentPage":1,"pageSize":10,"totalTasks":0,"totalPages":1}}
```

```sh
curl 'http://localhost:4000/tasks?status=pending&limit=10'
```

### 4. GET `/tasks/search` — Search tasks

Search tasks. The response message uses the trimmed keyword and total matching count.

- **Path parameters:** None.
- **Query parameters:** Required `keyword`: string, trimmed length 1–100, matched as a case-insensitive substring in title or description. Also accepts **L** (including its defaults and limits); filters such as `status` are not accepted.
- **Request body:** None.
- **Status codes:** 200 success; 400 `INVALID_QUERY`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Found 0 task(s) matching \"review\".","data":[],"pagination":{"currentPage":1,"pageSize":10,"totalTasks":0,"totalPages":1}}
```

```sh
curl 'http://localhost:4000/tasks/search?keyword=review'
```

### 5. GET `/tasks/assignee/:assignee` — Tasks by assignee

Tasks by assignee. An unknown assignee returns an empty list rather than 404. The message preserves the path spelling.

- **Path parameters:** `assignee`: URL-encoded assignee string; see shared path rules.
- **Query parameters:** **L** plus `status` (task status enum), `priority` (task priority enum), and `projectId` (exact project ID). Filters combine with AND. The path fixes `assignee`; an `assignee` query parameter is rejected with `400 INVALID_QUERY`.
- **Request body:** None.
- **Status codes:** 200 success; 400 `INVALID_QUERY`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Tasks for assignee \"Alex\" retrieved successfully.","data":[],"pagination":{"currentPage":1,"pageSize":10,"totalTasks":0,"totalPages":1}}
```

```sh
curl 'http://localhost:4000/tasks/assignee/Alex?status=pending&priority=high&page=1&limit=5&sort=priority&order=desc'
```

### 6. GET `/tasks/:id` — Get task

Get task.

- **Path parameters:** `id`: exact task ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; 404 `TASK_NOT_FOUND`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Task retrieved successfully.","data":{"id":"a4b70f31-1b68-4f4b-8542-cdeef8ee9081","title":"Review API docs","description":"","status":"pending","priority":"medium","assignee":"Alex","projectId":null,"dueDate":null,"createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z","completedAt":null}}
```

```sh
curl 'http://localhost:4000/tasks/a4b70f31-1b68-4f4b-8542-cdeef8ee9081'
```

### 7. PUT `/tasks/:id` — Update task

Update task. A supplied projectId is checked before looking up the task, so an invalid reference may take precedence over task-not-found.

- **Path parameters:** `id`: exact task ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** Nonempty partial **T** object. Any subset of the seven writable task fields is accepted; supplied fields obey the shared rules.
- **Status codes:** 200 success; 400 `VALIDATION_ERROR`; 400 `INVALID_PROJECT_ID`; 404 `TASK_NOT_FOUND`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Task updated successfully.","data":{"id":"a4b70f31-1b68-4f4b-8542-cdeef8ee9081","title":"Review API docs","description":"","status":"pending","priority":"high","assignee":"Alex","projectId":null,"dueDate":null,"createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T11:00:00.000Z","completedAt":null}}
```

```sh
curl -X PUT 'http://localhost:4000/tasks/a4b70f31-1b68-4f4b-8542-cdeef8ee9081' \
  -H 'Content-Type: application/json' \
  -d '{"priority":"high"}'
```

### 8. DELETE `/tasks/:id` — Delete task

Delete task.

- **Path parameters:** `id`: exact task ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; 404 `TASK_NOT_FOUND`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Task deleted successfully.","data":{"id":"a4b70f31-1b68-4f4b-8542-cdeef8ee9081"}}
```

```sh
curl -X DELETE 'http://localhost:4000/tasks/a4b70f31-1b68-4f4b-8542-cdeef8ee9081'
```

### 9. POST `/projects` — Create project

Create project.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** **P**: required `name`; optional `description` and `status`. See shared field types, defaults, and rules.
- **Status codes:** 201 success; 400 `VALIDATION_ERROR`; 409 `PROJECT_NAME_EXISTS`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project created successfully.","data":{"id":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","name":"Website Redesign","description":"","status":"active","createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z"}}
```

```sh
curl -X POST 'http://localhost:4000/projects' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Website Redesign"}'
```

### 10. GET `/projects` — List projects

List projects. Returns all projects in stored order, with no pagination. An empty collection returns [].

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Projects retrieved successfully.","data":[{"id":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","name":"Website Redesign","description":"","status":"active","createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z"}]}
```

```sh
curl 'http://localhost:4000/projects'
```

### 11. GET `/projects/:id` — Get project

Get project.

- **Path parameters:** `id`: exact project ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; 404 `PROJECT_NOT_FOUND`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project retrieved successfully.","data":{"id":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","name":"Website Redesign","description":"","status":"active","createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z"}}
```

```sh
curl 'http://localhost:4000/projects/68f4153b-a20a-4df2-afd0-06e7fd6e65aa'
```

### 12. PUT `/projects/:id` — Update project

Update project.

- **Path parameters:** `id`: exact project ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** Nonempty partial **P** object containing `name`, `description`, and/or `status`, with shared field rules.
- **Status codes:** 200 success; 400 `VALIDATION_ERROR`; 404 `PROJECT_NOT_FOUND`; 409 `PROJECT_NAME_EXISTS`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project updated successfully.","data":{"id":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","name":"Website Redesign","description":"","status":"on_hold","createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T11:00:00.000Z"}}
```

```sh
curl -X PUT 'http://localhost:4000/projects/68f4153b-a20a-4df2-afd0-06e7fd6e65aa' \
  -H 'Content-Type: application/json' \
  -d '{"status":"on_hold"}'
```

### 13. DELETE `/projects/:id` — Delete project

Delete project. Pending/in-progress tasks block deletion. Otherwise completed/cancelled tasks remain, their projectId becomes null, and their updatedAt is refreshed. unlinkedTasks counts affected tasks. This spans two files without a transaction.

- **Path parameters:** `id`: exact project ID string; see shared path rules.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; 404 `PROJECT_NOT_FOUND`; 409 `PROJECT_HAS_ACTIVE_TASKS`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project deleted successfully.","data":{"id":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","unlinkedTasks":0}}
```

```sh
curl -X DELETE 'http://localhost:4000/projects/68f4153b-a20a-4df2-afd0-06e7fd6e65aa'
```

### 14. GET `/projects/:id/tasks` — Project tasks

Project tasks. Checks that the project exists before returning its tasks.

- **Path parameters:** `id`: exact project ID string; see shared path rules.
- **Query parameters:** **L** plus `status` (task status enum), `priority` (task priority enum), and `assignee` (trimmed, case-insensitive exact match). Filters combine with AND. The path fixes `projectId`; a `projectId` query parameter is rejected with `400 INVALID_QUERY`.
- **Request body:** None.
- **Status codes:** 200 success; 400 `INVALID_QUERY`; 404 `PROJECT_NOT_FOUND`; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project tasks retrieved successfully.","data":[],"pagination":{"currentPage":1,"pageSize":10,"totalTasks":0,"totalPages":1}}
```

```sh
curl 'http://localhost:4000/projects/68f4153b-a20a-4df2-afd0-06e7fd6e65aa/tasks?status=pending&priority=high&assignee=Alex&page=1&limit=5&sort=title&order=asc'
```

### 15. GET `/reports/summary` — Summary report

Summary report. Counts all statuses and active overdue tasks; completionRate is completed / all tasks × 100.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Summary report generated successfully.","data":{"totalTasks":0,"completedTasks":0,"pendingTasks":0,"inProgressTasks":0,"cancelledTasks":0,"overdueTasks":0,"completionRate":0}}
```

```sh
curl 'http://localhost:4000/reports/summary'
```

### 16. GET `/reports/completed` — Completion report

Completion report. Returns completion counts and rate, not a task list.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Completed tasks report generated successfully.","data":{"completedTasks":0,"totalTasks":0,"completionRate":0}}
```

```sh
curl 'http://localhost:4000/reports/completed'
```

### 17. GET `/reports/pending` — Pending report

Pending report. Separately counts pending and in-progress tasks. highPriorityPendingTasks contains full task objects with either active status and high/urgent priority.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Pending tasks report generated successfully.","data":{"pendingTasks":0,"inProgressTasks":0,"highPriorityPendingCount":0,"highPriorityPendingTasks":[]}}
```

```sh
curl 'http://localhost:4000/reports/pending'
```

### 18. GET `/reports/priority` — Priority report

Priority report. Counts every task by priority and calculates each percentage of all tasks.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Priority distribution report generated successfully.","data":{"totalTasks":0,"distribution":{"low":{"count":0,"percentage":0},"medium":{"count":0,"percentage":0},"high":{"count":0,"percentage":0},"urgent":{"count":0,"percentage":0}}}}
```

```sh
curl 'http://localhost:4000/reports/priority'
```

### 19. GET `/reports/assignees` — Assignee report

Assignee report. Groups names case-insensitively, preserves the first encountered spelling, and sorts by assignee name. Empty data returns [].

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Assignee report generated successfully.","data":[{"assignee":"Alex","totalTasks":1,"completedTasks":0,"pendingTasks":1,"inProgressTasks":0,"completionRate":0}]}
```

```sh
curl 'http://localhost:4000/reports/assignees'
```

### 20. GET `/reports/projects` — Project report

Project report. Includes each stored project, even with no tasks, in storage order. Adds a projectId:null, projectName:"Unassigned" bucket only when unassigned tasks exist. Empty tasks and projects return [].

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Project report generated successfully.","data":[{"projectId":"68f4153b-a20a-4df2-afd0-06e7fd6e65aa","projectName":"Website Redesign","totalTasks":0,"completedTasks":0,"pendingTasks":0,"inProgressTasks":0,"completionPercentage":0}]}
```

```sh
curl 'http://localhost:4000/reports/projects'
```

### 21. GET `/reports/overdue` — Overdue report

Overdue report. Returns active tasks with dueDate strictly before now, sorted earliest due first. Each full task object adds daysOverdue = floor(elapsed milliseconds / 86400000), so a recently overdue task can have 0 days.

- **Path parameters:** None.
- **Query parameters:** Ignored; no supported query parameters.
- **Request body:** None.
- **Status codes:** 200 success; common errors above also apply.

Response example:

```json
{"success":true,"message":"Overdue tasks report generated successfully.","data":{"count":0,"tasks":[]}}
```

```sh
curl 'http://localhost:4000/reports/overdue'
```

## Report interpretation

Percentages are rounded to two decimals, with zero when the denominator is zero. Cancelled tasks count in totals and percentage denominators, although assignee/project rows do not expose a separate cancelled count. Reports are computed from fresh collection reads without pagination. `/reports/projects` reads tasks and projects separately, so it is not a transactional snapshot. The zero-count examples above represent empty data; the assignee example illustrates one pending task, and the project example illustrates one empty stored project.

## Source verification

The behavior above was checked against these implementations:

| Behavior | Source |
|---|---|
| Assignee/project sub-list query filters and list controls | `src/routes/taskRoutes.js`, `src/routes/projectRoutes.js`, `validateSubListQuery` in `src/middleware/validation.js` |
| Combining filters with the URL's assignee/project | `listByAssignee` in `src/controllers/taskController.js`, `getProjectTasks` in `src/services/projectService.js`, `filterTasks` in `src/services/taskService.js` |
| Repeated query parameters return 400 INVALID_QUERY on validated routes | `validateQuery` in `src/middleware/validation.js` rejects non-string values |
| Non-JSON Content-Type returns 400 VALIDATION_ERROR with a JSON header hint | `checkBodyIsObject` and task/project body validators in `src/middleware/validation.js` |
| Date-only dueDate is stored at 23:59:59.999 UTC | `toIsoDate`, `createTask`, and `updateTask` in `src/services/taskService.js` |
| Malformed path encoding returns 400 BAD_REQUEST; stacks only on 5xx in development | Express client-error conversion and stack condition in `src/middleware/errorHandler.js` |

Source review does not imply a dedicated automated test for every behavior; see [test cases](TEST_CASES.md) for recorded execution evidence and coverage limits.
