const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

function createProjectController(projectService) {
  return {
    list: asyncHandler(async (req, res) => {
      const projects = await projectService.listProjects();
      sendSuccess(res, { message: 'Projects retrieved successfully.', data: projects });
    }),

    getById: asyncHandler(async (req, res) => {
      const project = await projectService.getProjectById(req.params.id);
      sendSuccess(res, { message: 'Project retrieved successfully.', data: project });
    }),

    create: asyncHandler(async (req, res) => {
      const project = await projectService.createProject(req.body);
      sendSuccess(res, { statusCode: 201, message: 'Project created successfully.', data: project });
    }),

    update: asyncHandler(async (req, res) => {
      const project = await projectService.updateProject(req.params.id, req.body);
      sendSuccess(res, { message: 'Project updated successfully.', data: project });
    }),

    remove: asyncHandler(async (req, res) => {
      const result = await projectService.deleteProject(req.params.id);
      sendSuccess(res, { message: 'Project deleted successfully.', data: result });
    }),

    listTasks: asyncHandler(async (req, res) => {
      const { data, pagination } = await projectService.getProjectTasks(req.params.id, req.query);
      sendSuccess(res, { message: 'Project tasks retrieved successfully.', data, pagination });
    }),
  };
}

module.exports = { createProjectController };
