# Test Cases

## Evidence and scope

All **Actual** cells below come only from the real `npm test` run saved in [.test_output.txt](.test_output.txt): **37 tests, 37 passed, 0 failed, 0 skipped**, duration **339.096208 ms**. Supplied run context: **2026-12-13, Node v26.13.0**. The output itself contains test names, timings, and totals; it does not print the date or Node version. It reports per-test pass/fail, not individual HTTP responses, so actual cells do not invent response transcripts.

Scenarios map to [PROJECT_SPEC.md section 15](../PROJECT_SPEC.md#15-testing-strategy), especially the section 15.2 groups shown in the scenario column. Storage and helper transitions also map to section 15.1. Steps and expected outcomes summarize existing assertions, not additional executions. Each expanded/generated test has its own row with its exact runner name and file. `tests/helpers.js` supplies setup/request/assertion helpers and defines no standalone tests.


## Automated cases

| ID | Scenario (spec mapping; exact test name + file) | Steps | Expected | Actual (saved run only) | Status |
|---|---|---|---|---|---|
| TC-01 | Projects; CRUD; Errors<br>`project CRUD, duplicate names, project tasks and deletion integrity`<br>`tests/projects.api.test.js` | List empty projects; create/get/list/update projects; create linked tasks; attempt deletion while active; finish tasks and delete; request missing project. | Trimmed name/default status; CRUD responses; duplicate names 409; project task list/pagination; active deletion 409; finished tasks unlinked; missing project 404. | Runner recorded ✔ (105.273875ms). | Pass |
| TC-02 | Projects; Validation; Query<br>`project validation rejects missing, malformed, immutable and unknown fields`<br>`tests/projects.api.test.js` | POST invalid project bodies; PUT invalid updates; request project tasks with limit=0. | 400 VALIDATION_ERROR for malformed/missing/immutable/unknown fields; 400 INVALID_QUERY for limit=0. | Runner recorded ✔ (12.067333ms). | Pass |
| TC-03 | Reports (unit math)<br>`percentage handles zero and rounds to two decimals`<br>`tests/reportService.test.js` | Calculate percentages for 0/0 and 1/3. | 0 and 33.33 respectively. | Runner recorded ✔ (0.894459ms). | Pass |
| TC-04 | Reports; Overdue (unit fixture)<br>`buildsummary fixed fixture`<br>`tests/reportService.test.js` | Build summary from four fixed tasks at the fixed reference time. | 4 total; one per status; 2 overdue; completion rate 25%. | Runner recorded ✔ (0.97475ms). | Pass |
| TC-05 | Reports (unit fixture)<br>`buildcompleted fixed fixture`<br>`tests/reportService.test.js` | Build completed report from four fixed tasks. | 1 completed of 4; completion rate 25%. | Runner recorded ✔ (2.029334ms). | Pass |
| TC-06 | Reports (unit fixture)<br>`buildpending fixed fixture`<br>`tests/reportService.test.js` | Build pending report from four fixed tasks. | 1 pending; 1 in progress; 2 high/urgent active tasks with exact records. | Runner recorded ✔ (0.126291ms). | Pass |
| TC-07 | Reports (unit fixture)<br>`buildpriority fixed fixture`<br>`tests/reportService.test.js` | Build priority report from four fixed tasks. | Each priority has count 1 and percentage 25%. | Runner recorded ✔ (0.103583ms). | Pass |
| TC-08 | Reports (unit fixture)<br>`buildassignees fixed fixture`<br>`tests/reportService.test.js` | Build assignee report from mixed-case names in four tasks. | Alex/alex grouped into 2 tasks at 0% completion; Sam has 2 at 50%; exact rows. | Runner recorded ✔ (8.4535ms). | Pass |
| TC-09 | Reports; Projects (unit fixture)<br>`buildprojects fixed fixture`<br>`tests/reportService.test.js` | Build project report with populated/empty projects and an unassigned task. | Populated project 3 tasks at 33.33%; empty project zeros; unassigned bucket 1 task. | Runner recorded ✔ (0.38925ms). | Pass |
| TC-10 | Reports; Overdue (unit fixture)<br>`buildoverdue fixed fixture`<br>`tests/reportService.test.js` | Build overdue report at the fixed reference time. | Only 2 active past-due tasks; earliest first; daysOverdue 3 and 1. | Runner recorded ✔ (0.285166ms). | Pass |
| TC-11 | Reports; Query (empty data)<br>`empty datasets return zero counts and empty lists`<br>`tests/reportService.test.js` | Call all seven report builders with empty task/project data. | Exact zero-count objects and empty arrays; no invalid percentages. | Runner recorded ✔ (0.155ms). | Pass |
| TC-12 | Overdue (boundaries)<br>`overdue boundary excludes due now, future, null and finished tasks`<br>`tests/reportService.test.js` | Check null, now, future, completed, and cancelled due-date cases. | All cases return false for isOverdue. | Runner recorded ✔ (0.235417ms). | Pass |
| TC-13 | Reports; Overdue<br>`all seven report endpoints calculate known data and exclude finished overdue tasks`<br>`tests/reports.api.test.js` | Create four known tasks in one project; GET all seven reports. | 200/success for all seven; exact counts/rows/percentages; only 2 active overdue tasks; positive integer daysOverdue. | Runner recorded ✔ (96.033583ms). | Pass |
| TC-14 | Reports (empty data)<br>`empty reports return zeros and empty lists`<br>`tests/reports.api.test.js` | GET all seven reports without creating tasks or projects. | 200/success; exact zero counts and empty lists for every report. | Runner recorded ✔ (6.885125ms). | Pass |
| TC-15 | §15.1 Storage (missing file)<br>`missing collection is created as an empty JSON array`<br>`tests/storage.test.js` | Read a missing tasks collection; read the created JSON file. | Both reads give an empty array. | Runner recorded ✔ (16.9995ms). | Pass |
| TC-16 | §15.1 Storage (corruption)<br>`corrupt collection is rejected without changing bytes: {broken json`<br>`tests/storage.test.js` | Write invalid JSON; try read and update; reread bytes after each rejection. | 500 DATA_FILE_CORRUPTED for both operations; bytes unchanged. | Runner recorded ✔ (4.121958ms). | Pass |
| TC-17 | §15.1 Storage (corruption)<br>`corrupt collection is rejected without changing bytes: {"not":"an array"}`<br>`tests/storage.test.js` | Write a JSON object instead of an array; try read and update; reread bytes. | 500 DATA_FILE_CORRUPTED for both operations; bytes unchanged. | Runner recorded ✔ (3.33575ms). | Pass |
| TC-18 | §15.1 Storage (queue/atomic writes); System<br>`50 concurrent updates retain every item and leave no temporary files`<br>`tests/storage.test.js` | Run 50 queued updates concurrently; inspect results, stored items, and directory. | Every ID retained in order; only tasks.json remains (no temporary files). | Runner recorded ✔ (81.53425ms). | Pass |
| TC-19 | §15.1 Storage (queue recovery)<br>`queue recovers after a failed mutation`<br>`tests/storage.test.js` | Reject one mutation; then write and read [1]. | Original mutation rejects with failed; next operation succeeds and stores [1]. | Runner recorded ✔ (7.822791ms). | Pass |
| TC-20 | Errors; System (health/header)<br>`health, standard 404, malformed JSON, body limit and server header`<br>`tests/system.api.test.js` | GET health and unknown route; POST malformed JSON and an oversized JSON body. | Health 200/ok with uptime/timestamp and no x-powered-by; unknown 404; INVALID_JSON 400; PAYLOAD_TOO_LARGE 413. | Runner recorded ✔ (58.131792ms). | Pass |
| TC-21 | Errors; System (production errors)<br>`production environment hides stack traces for validation and storage errors`<br>`tests/system.api.test.js` | Start production app; POST invalid task; corrupt tasks.json; GET tasks and reread file. | 400 VALIDATION_ERROR and 500 DATA_FILE_CORRUPTED; no stacks or data directory leak; corrupt bytes preserved. | Runner recorded ✔ (13.878708ms). | Pass |
| TC-22 | System (logger)<br>`logger writes the expected health line through logWrite`<br>`tests/system.api.test.js` | Capture logWrite output while requesting health. | Exactly one line matching timestamp, GET /health, 200, and integer milliseconds. | Runner recorded ✔ (5.3165ms). | Pass |
| TC-23 | Query (filters)<br>`filters individually and together; assignee is case insensitive`<br>`tests/taskService.test.js` | Filter fixed tasks individually and in combination; vary assignee case/whitespace. | Exact matching ID lists for status, priority, project, assignee, combined and no-match filters. | Runner recorded ✔ (0.810167ms). | Pass |
| TC-24 | Query (search)<br>`search matches title and description without case sensitivity`<br>`tests/taskService.test.js` | Search fixed task titles/descriptions with mixed case, whitespace, and no match. | API matches a/c; ALPHA matches b; missing returns []. | Runner recorded ✔ (0.109834ms). | Pass |
| TC-25 | Query (sorting)<br>`sorting uses priority rank, dates, title and null due dates last in both orders`<br>`tests/taskService.test.js` | Sort fixture in both orders by priority/title/createdAt/updatedAt/dueDate; inspect original/default order. | Exact ID order; semantic priority rank; null due dates last both ways; original unchanged; default newest first. | Runner recorded ✔ (0.166083ms). | Pass |
| TC-26 | Query (pagination/empty data)<br>`pagination returns exact metadata including empty and out of range pages`<br>`tests/taskService.test.js` | Paginate 4 tasks at page 2/limit 3; paginate empty data; request out-of-range page. | Exact records/metadata; empty defaults page 1/limit 10/totalPages 1; out-of-range data []. | Runner recorded ✔ (0.116958ms). | Pass |
| TC-27 | CRUD (§15.1 completedAt transitions)<br>`completedAt is set, preserved and cleared for every transition`<br>`tests/taskService.test.js` | Enter completed from each other status; remain completed; leave completed for each other status. | Timestamp set, preserved, or cleared to null as appropriate. | Runner recorded ✔ (0.091542ms). | Pass |
| TC-28 | CRUD; Errors; Query (empty list)<br>`task CRUD, defaults, partial updates, completedAt and GET after DELETE`<br>`tests/tasks.api.test.js` | List empty tasks; create/get/list; complete and partially update; reopen; create completed task; delete; GET/PUT/DELETE removed ID. | Defaults/trimming/timestamps and pagination exact; completedAt transitions correct; delete 200; removed ID operations 404 TASK_NOT_FOUND. | Runner recorded ✔ (86.918417ms). | Pass |
| TC-29 | Validation; Errors<br>`all task body validation paths reject invalid input`<br>`tests/tasks.api.test.js` | POST invalid field values and PUT invalid/immutable/unknown fields; try unknown project on create/update; reread task. | 400 VALIDATION_ERROR with matching field details; 400 INVALID_PROJECT_ID; original title unchanged. | Runner recorded ✔ (23.457ms). | Pass |
| TC-30 | Query (search/filters/pagination/sort)<br>`search, assignee route, combined filters, pagination and sorting`<br>`tests/tasks.api.test.js` | Create four varied tasks; search title/description; request assignee and combined filters; paginate; sort; request distant page. | Exact matched IDs; case-insensitive search/assignee; page metadata; priority rank and null-last date sorting; distant page empty. | Runner recorded ✔ (10.867917ms). | Pass |
| TC-31 | Query (invalid parameters)<br>`invalid query parameters return INVALID_QUERY`<br>`tests/tasks.api.test.js` | Request invalid/unknown/empty/repeated list/search parameters and assignee override; request invalid and valid sub-list status. | Invalid requests 400 INVALID_QUERY; valid assignee status filter returns 200. | Runner recorded ✔ (8.819792ms). | Pass |
| TC-32 | System (persistence/concurrent creates)<br>`50 parallel POST requests persist 50 unique tasks across app recreation`<br>`tests/tasks.api.test.js` | POST 50 tasks concurrently; list them; close without removing data; recreate app using same directory and list again. | 50 unique IDs and 50 total tasks; same IDs persist after app recreation. | Runner recorded ✔ (39.000334ms). | Pass |
| TC-33 | Regression<br>`malformed URL encoding returns 400 BAD_REQUEST instead of 500`<br>`tests/regression.api.test.js` | GET /tasks/%E0%A4%A | 400 BAD_REQUEST | Runner recorded ✔. | Pass |
| TC-34 | Regression<br>`repeated projectId or assignee query parameters return 400 INVALID_QUERY`<br>`tests/regression.api.test.js` | GET /tasks?projectId=a&projectId=b and assignee=a&assignee=b | 400 INVALID_QUERY | Runner recorded ✔. | Pass |
| TC-35 | Regression<br>`non-JSON Content-Type gets a helpful validation message`<br>`tests/regression.api.test.js` | POST /tasks with Content-Type text/plain | 400 VALIDATION_ERROR, hint mentions Content-Type: application/json | Runner recorded ✔. | Pass |
| TC-36 | Regression<br>`date-only dueDate is stored as the end of that day (UTC)`<br>`tests/regression.api.test.js` | POST task with dueDate 2027-01-31 | dueDate = 2027-01-31T23:59:59.999Z | Runner recorded ✔. | Pass |
| TC-37 | Regression<br>`sub-list routes filter by status`<br>`tests/regression.api.test.js` | Create pending + completed tasks for Alex in a project; GET /tasks/assignee/alex?status=completed and /projects/:id/tasks?status=completed | Only the completed task returned by both | Runner recorded ✔. | Pass |# Test Cases

## Coverage limits

The table maps the tests that exist; a passing aggregate test does not establish unasserted behavior. The code-review fixes have dedicated regression tests (TC-33 to TC-37). The assignee sub-list test checks acceptance of a valid status filter, not its filtered contents. Production stack suppression is asserted. No test cases were added or assertions changed for this documentation task.

## Postman collection (automated run with Newman)

Requests below are listed from [TaskFlow.postman_collection.json](../postman/TaskFlow.postman_collection.json), in collection order. They are separate from the automated run and map to the manual collection requirement in section 15.3. Import the collection and environment, select the environment, set baseUrl, and run against disposable demo data; create requests save IDs needed by later requests. **Real run on 2026-12-13:** `npx newman@6 run postman/TaskFlow.postman_collection.json -e postman/TaskFlow.postman_environment.json` against a server using a temporary empty data directory: **44 requests, 89 assertions, 0 failed**. Manual runs in the Postman app and screenshots are still the owner's task.

| ID | Folder / request | Method | URL | Status |
|---|---|---|---|---|
| PM-01 | Health Check / Health | GET | `{{baseUrl}}/health` | Pass (Newman) |
| PM-02 | Task Management / Create task | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-03 | Task Management / List tasks | GET | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-04 | Task Management / Get task | GET | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-05 | Task Management / Update task | PUT | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-06 | Task Management / Delete task | DELETE | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-07 | Task Management / GET after DELETE | GET | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-08 | Filtering & Searching / Create searchable task | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-09 | Filtering & Searching / Combined filters | GET | `{{baseUrl}}/tasks?status=pending&priority=high&assignee=alex` | Pass (Newman) |
| PM-10 | Filtering & Searching / Search case insensitive | GET | `{{baseUrl}}/tasks/search?keyword=API` | Pass (Newman) |
| PM-11 | Filtering & Searching / Assignee tasks | GET | `{{baseUrl}}/tasks/assignee/Alex` | Pass (Newman) |
| PM-12 | Filtering & Searching / Pagination | GET | `{{baseUrl}}/tasks?page=1&limit=2` | Pass (Newman) |
| PM-13 | Filtering & Searching / Priority ranking | GET | `{{baseUrl}}/tasks?sort=priority&order=asc` | Pass (Newman) |
| PM-14 | Filtering & Searching / Due date sorting | GET | `{{baseUrl}}/tasks?sort=dueDate&order=desc` | Pass (Newman) |
| PM-15 | Project Management / Create project | POST | `{{baseUrl}}/projects` | Pass (Newman) |
| PM-16 | Project Management / List projects | GET | `{{baseUrl}}/projects` | Pass (Newman) |
| PM-17 | Project Management / Get project | GET | `{{baseUrl}}/projects/{{projectId}}` | Pass (Newman) |
| PM-18 | Project Management / Duplicate project name | POST | `{{baseUrl}}/projects` | Pass (Newman) |
| PM-19 | Project Management / Update project | PUT | `{{baseUrl}}/projects/{{projectId}}` | Pass (Newman) |
| PM-20 | Project Management / Create project task | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-21 | Project Management / Project tasks | GET | `{{baseUrl}}/projects/{{projectId}}/tasks` | Pass (Newman) |
| PM-22 | Project Management / Delete with active task | DELETE | `{{baseUrl}}/projects/{{projectId}}` | Pass (Newman) |
| PM-23 | Project Management / Complete project task | PUT | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-24 | Project Management / Delete project and unlink task | DELETE | `{{baseUrl}}/projects/{{projectId}}` | Pass (Newman) |
| PM-25 | Project Management / Verify unlinked task | GET | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-26 | Project Management / Deleted project | GET | `{{baseUrl}}/projects/{{projectId}}` | Pass (Newman) |
| PM-27 | Reports / summary report | GET | `{{baseUrl}}/reports/summary` | Pass (Newman) |
| PM-28 | Reports / completed report | GET | `{{baseUrl}}/reports/completed` | Pass (Newman) |
| PM-29 | Reports / pending report | GET | `{{baseUrl}}/reports/pending` | Pass (Newman) |
| PM-30 | Reports / priority report | GET | `{{baseUrl}}/reports/priority` | Pass (Newman) |
| PM-31 | Reports / assignees report | GET | `{{baseUrl}}/reports/assignees` | Pass (Newman) |
| PM-32 | Reports / projects report | GET | `{{baseUrl}}/reports/projects` | Pass (Newman) |
| PM-33 | Reports / overdue report | GET | `{{baseUrl}}/reports/overdue` | Pass (Newman) |
| PM-34 | Error Handling / Unknown route | GET | `{{baseUrl}}/unknown` | Pass (Newman) |
| PM-35 | Error Handling / Unknown task | GET | `{{baseUrl}}/tasks/missing-id` | Pass (Newman) |
| PM-36 | Error Handling / Missing required fields | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-37 | Error Handling / Invalid priority | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-38 | Error Handling / Invalid status | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-39 | Error Handling / Impossible date | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-40 | Error Handling / Unknown project | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-41 | Error Handling / Immutable field | PUT | `{{baseUrl}}/tasks/{{taskId}}` | Pass (Newman) |
| PM-42 | Error Handling / Unknown field | POST | `{{baseUrl}}/tasks` | Pass (Newman) |
| PM-43 | Error Handling / Invalid query | GET | `{{baseUrl}}/tasks?limit=101` | Pass (Newman) |
| PM-44 | Error Handling / Malformed JSON | POST | `{{baseUrl}}/tasks` | Pass (Newman) |

## Screenshots

None captured yet. Real Postman screenshots must be captured manually by the owner; no screenshots are fabricated.
