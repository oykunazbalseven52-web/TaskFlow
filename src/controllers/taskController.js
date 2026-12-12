const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

function createTaskController(taskService) {
  return {
    list: asyncHandler(async (req, res) => {
      const { data, pagination } = await taskService.listTasks(req.query);
      sendSuccess(res, { message: 'Tasks retrieved successfully.', data, pagination });
    }),

    search: asyncHandler(async (req, res) => {
      const { data, pagination } = await taskService.search(req.query);
      sendSuccess(res, { message: `Found ${pagination.totalTasks} task(s) matching "${req.query.keyword.trim()}".`, data, pagination });
    }),

    listByAssignee: asyncHandler(async (req, res) => {
      const { data, pagination } = await taskService.listTasks({ ...req.query, assignee: req.params.assignee });
      sendSuccess(res, { message: `Tasks for assignee "${req.params.assignee}" retrieved successfully.`, data, pagination });
    }),

    getById: asyncHandler(async (req, res) => {
      const task = await taskService.getTaskById(req.params.id);
      sendSuccess(res, { message: 'Task retrieved successfully.', data: task });
    }),

    create: asyncHandler(async (req, res) => {
      const task = await taskService.createTask(req.body);
      sendSuccess(res, { statusCode: 201, message: 'Task created successfully.', data: task });
    }),

    update: asyncHandler(async (req, res) => {
      const task = await taskService.updateTask(req.params.id, req.body);
      sendSuccess(res, { message: 'Task updated successfully.', data: task });
    }),

    remove: asyncHandler(async (req, res) => {
      const result = await taskService.deleteTask(req.params.id);
      sendSuccess(res, { message: 'Task deleted successfully.', data: result });
    }),
  };
}

module.exports = { createTaskController };
