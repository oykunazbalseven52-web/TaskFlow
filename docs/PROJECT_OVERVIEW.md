# Project Overview

## Purpose and problem

TaskFlow is an educational backend for project and task management. It demonstrates how a small REST API can validate work items, preserve records across restarts, and compute progress from stored data. Teams tracking work in scattered notes can struggle to identify ownership, priorities, incomplete tasks, and overdue work. TaskFlow models those concerns through a compact API rather than a user interface.

## Scenario and solution

In a demonstration scenario, a team creates a “Website Redesign” project, assigns tasks to Alex and Maria, and moves tasks from pending to in progress and completed. A client such as Postman lists tasks by project, assignee, status, or priority; keyword search locates matching titles and descriptions. Reports then show completion rates, workload by assignee, and overdue active tasks.

Assignees are plain strings, not user accounts. The solution provides no login, permissions, notifications, or employee directory. It must use fictional demonstration data rather than real company information.

## Architecture

`src/server.js` starts the application created by `createApp()` in `src/app.js`. Requests pass through a logger and a JSON parser limited to 100 KB. Routers select handlers and attach validation where needed; controllers translate service results into a consistent JSON envelope. Services implement task transitions, project rules, filtering, and report calculations. The storage utility reads and updates JSON arrays in `tasks.json` and `projects.json`.

Each storage instance serializes reads and read/modify/write operations per collection. Writes use a temporary file followed by rename. Missing files are initialized as empty arrays; invalid JSON or a non-array root raises `DATA_FILE_CORRUPTED` without resetting the file. This is a single-process design, with neither shared-process locking nor cross-file transactions. In particular, checking a project reference and writing a task are separate operations.

Validation and service errors reach one error handler. Successful responses contain `success`, `message`, and `data`; paginated task lists add `pagination`. Errors contain a machine-readable code and may include field details. Development responses also include error stacks. Request logs include URLs and query strings but omit bodies and headers.

## Functionalities

The 21 explicit endpoints comprise health, seven task endpoints, six project endpoints, and seven reports. Tasks support create, list, search, assignee lookup, get, partial update, and delete. Filters combine with AND semantics. Lists paginate and sort by creation/update time, due date, semantic priority, or title. Search matches title and description without case sensitivity.

Task completion timestamps are managed by the server: entering completed sets `completedAt`, leaving it clears the timestamp, and remaining completed preserves it. Optional project references must exist when checked. Project names are unique without case sensitivity. Deleting a project with pending or in-progress tasks returns a conflict; otherwise linked tasks remain and are unlinked from the deleted project.

Reports calculate summaries, completed work, pending/in-progress high-priority work, priority distribution, assignee statistics, project statistics, and overdue tasks. Completion rates include cancelled tasks in the denominator and round to two decimals. Overdue means a due date strictly before now with pending or in-progress status. Empty datasets produce zero rates and empty lists as appropriate.

The seed command generates four projects and 28 tasks across five assignees. It refuses to replace existing or invalid data without `--force`. Forced replacement attempts timestamped backups, but the script suppresses copy failures; backups require verification.

## Technology choices

Node.js >=20 provides filesystem promises, UUID generation, watch mode, and a built-in test runner without extra packages. CommonJS JavaScript avoids a compilation step. Express 4 is the sole runtime dependency and supplies routing, JSON parsing, and middleware composition. JSON files keep setup independent of an external database while making the persistence model easy to inspect.

Configuration comes from shell environment variables; npm scripts do not automatically load `.env`. The application factory permits isolated data directories for tests. `npm test` runs unit and API tests using temporary data directories and ephemeral listener ports, including persistence and concurrent task creation checks. A Postman collection and environment export support manual requests; set the imported environment baseUrl to the running server (the documentation uses port 4000).

## Expected outcomes and boundaries

The project offers a readable example of layered backend design, request validation, structured errors, file persistence, and dynamically computed reports. Users can run a local demonstration, seed fictional work, and inspect API responses with curl or Postman. Screenshots must be captured manually in Postman and stored in `screenshots/`.

Production readiness is outside the present scope. Authentication, authorization, a transactional database, expanded automated coverage, and operational hardening remain future work. The current storage model targets small demonstrations in one process and is not appropriate for real company data.
