# TaskFlow

TaskFlow is a backend REST API for managing projects, assigned tasks, and progress reports. It is an educational demonstration accessed through curl, Postman, or another HTTP client; there is no frontend.

## Features

- Task and project CRUD, with partial PUT updates.
- Task filtering, case-insensitive title/description search and assignee matching, pagination, and sorting.
- Automatic completion timestamps and project-reference checks.
- Seven reports covering completion, pending work, priorities, assignees, projects, and overdue tasks.
- Consistent JSON responses, validation, centralized errors, and request logging.
- JSON persistence with per-file queues and temporary-file/rename writes; corrupt files produce errors rather than being reset.

## Technology and architecture

Node.js >=20, CommonJS JavaScript, and Express 4 (the only runtime dependency). Storage uses `fs/promises`; IDs use `crypto.randomUUID()`. No build step or database service is required.

Requests pass through logging and the 100 KB JSON parser, then routes → validation where configured → controllers → services → storage. Errors reach a central handler. `src/app.js` exports `createApp(options)`; `src/server.js` starts the listener.

```text
src/
  config/        Environment settings and shared constants
  routes/        Task, project, and report URLs
  controllers/   HTTP response handling
  services/      Business rules and reports
  middleware/    Validation, logging, errors, and unknown routes
  utils/         Storage, response helpers, AppError, async wrapper
  app.js         Application factory
  server.js      Server entry point
scripts/seed.js   Demo data generator
data/           tasks.json and projects.json (default storage)
docs/            Project overview and API reference
tests/           Unit and API tests with temporary data directories
postman/         Postman collection and environment exports
screenshots/     Manually captured Postman screenshots
```

## Installation and configuration

Install Node.js >=20 and run from the project directory:

```sh
npm install
cp .env.example .env
```

`.env.example` lists the configuration, but the npm scripts do **not** load `.env`. Supply variables from the shell, for example `PORT=4000 npm start`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Listener port; examples below explicitly use 4000 |
| `NODE_ENV` | `development` | Error stacks included only for 5xx responses in exactly `development` |
| `DATA_DIR` | Project's `data/` directory | JSON storage directory; relative values resolve from the working directory |
| `LOG_TO_FILE` | `false` | Exactly `true` also appends requests to `logs/app.log` |

Logs include timestamp, method, original URL (including query), status, and elapsed milliseconds. Bodies and headers are not logged.

## Running

```sh
PORT=4000 npm start
PORT=4000 npm run dev
npm run seed
npm run seed -- --force
```

`start` runs Node; `dev` uses Node's watch mode. Run one server at a time. Seed generates 4 projects, 28 tasks, and 5 assignees with dates relative to execution time. It leaves files unchanged if either contains records or is not a valid JSON array. `--force` replaces that data after attempting copies into `<DATA_DIR>/backups/<timestamp>/`; copy failures are suppressed by the script, so verify backups before relying on them. Empty/missing collections may be seeded without force. Stop the server before seeding because seed writes bypass the server's queues. Use `DATA_DIR=/path/to/demo npm run seed` to choose another directory.

## Endpoints

All paths are relative to `http://localhost:4000`. There are 21 explicit endpoints; unmatched routes return JSON 404 errors.

| Method | URL | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/tasks` | Create task |
| GET | `/tasks` | List tasks |
| GET | `/tasks/search` | Search tasks |
| GET | `/tasks/assignee/:assignee` | Tasks by assignee |
| GET | `/tasks/:id` | Get task |
| PUT | `/tasks/:id` | Update task |
| DELETE | `/tasks/:id` | Delete task |
| POST | `/projects` | Create project |
| GET | `/projects` | List projects |
| GET | `/projects/:id` | Get project |
| PUT | `/projects/:id` | Update project |
| DELETE | `/projects/:id` | Delete project |
| GET | `/projects/:id/tasks` | Project tasks |
| GET | `/reports/summary` | Summary report |
| GET | `/reports/completed` | Completion report |
| GET | `/reports/pending` | Pending report |
| GET | `/reports/priority` | Priority report |
| GET | `/reports/assignees` | Assignee report |
| GET | `/reports/projects` | Project report |
| GET | `/reports/overdue` | Overdue report |

`GET /tasks/assignee/:assignee` accepts `status`, `priority`, `projectId`, and `page`/`limit`/`sort`/`order`; `GET /projects/:id/tasks` accepts `status`, `priority`, `assignee`, and the same list controls. Filters combine with AND; the URL fixes the assignee or project, so repeating that filter in the query is rejected. List defaults are `page=1`, `limit=10`, `sort=createdAt`, `order=desc`; limit must be 1–100.

On validated task list/search routes, repeated query parameters return `400 INVALID_QUERY`. Malformed URL encoding in path parameters returns `400 BAD_REQUEST`. Task/project POST and PUT requests with a missing or non-JSON Content-Type return `400 VALIDATION_ERROR` with a hint to send `Content-Type: application/json`. Date-only `dueDate` values are stored at the end of that UTC day: `YYYY-MM-DDT23:59:59.999Z`. Error stacks appear only on 5xx responses in development.

See [API documentation](docs/API_DOCUMENTATION.md) for all parameters, response shapes, and error codes, and [project overview](docs/PROJECT_OVERVIEW.md) for context.

## Example requests and responses

Examples are illustrative; generated IDs and timestamps vary.

```sh
curl -X POST http://localhost:4000/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"Review API docs","assignee":"Alex","priority":"high"}'
```

```json
{"success":true,"message":"Task created successfully.","data":{"id":"a4b70f31-1b68-4f4b-8542-cdeef8ee9081","title":"Review API docs","description":"","status":"pending","priority":"high","assignee":"Alex","projectId":null,"dueDate":null,"createdAt":"2026-12-13T10:00:00.000Z","updatedAt":"2026-12-13T10:00:00.000Z","completedAt":null}}
```

```sh
curl 'http://localhost:4000/tasks?status=pending&priority=high&limit=5'
curl http://localhost:4000/reports/completed
```

For an empty dataset, the second request returns:

```json
{"success":true,"message":"Completed tasks report generated successfully.","data":{"completedTasks":0,"totalTasks":0,"completionRate":0}}
```

## Postman

In Postman, use **Import** to import both `postman/TaskFlow.postman_collection.json` and `postman/TaskFlow.postman_environment.json`. Select the **TaskFlow Local** environment and change `baseUrl` from its exported `http://localhost:3000` value to `http://localhost:4000` before sending requests. Start the server on port 4000 as shown above. Run collection folders in order against a disposable demo instance; requests can create, update, and delete records. Create requests save collection IDs for later requests, and scripts check expected HTTP status and `success`. You can also use IDs returned by create requests manually.

## Testing

```sh
npm test
```

This invokes `node --test tests/`. Unit tests cover storage, task helpers, and report calculations; API tests cover tasks, projects, reports, and system behavior. API helpers use temporary directories via `createApp({ dataDir, logEnabled: false })` and ephemeral listener ports (`listen(0)`), then clean them up, keeping repository data untouched. Persistence and concurrent creation are also exercised. The recorded real run on 2026-12-13 (Node v26.13.0) passed all 37 tests with zero failures; see [raw test output](docs/.test_output.txt) and [test cases](docs/TEST_CASES.md).

The Postman collection was also run automatically with Newman against an empty temporary data directory (44 requests, 89 assertions, 0 failed):

```sh
PORT=4000 DATA_DIR=$(mktemp -d) npm start
npx newman run postman/TaskFlow.postman_collection.json -e postman/TaskFlow.postman_environment.json --env-var baseUrl=http://localhost:4000
```

Running the collection inside the Postman app is a manual step.

## Screenshots

Screenshots belong in `screenshots/` and must be captured manually in Postman. No screenshots are fabricated, and this documentation does not claim that request screenshots have been captured.

## Limitations

There is no authentication or authorization. JSON files are suitable only for small demonstrations, with full-collection reads and rewrites. Queues belong to one application/storage instance: run a single process, with no shared writers. Project/task operations are not cross-file transactions; simultaneous project deletion and task creation can race. Storage checks JSON syntax and array shape, not every stored record. This application is not suitable for real company data.

## Future improvements

Expand automated test coverage, add authentication and authorization, database transactions and indexes, stronger stored-record validation, and deployment hardening. These are proposed improvements, not implemented features.
