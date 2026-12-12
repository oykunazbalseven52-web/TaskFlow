const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// Builds one handler per report: calls the service function and wraps the result.
function createReportController(reportService) {
  const handler = (name, message) =>
    asyncHandler(async (req, res) => sendSuccess(res, { message, data: await reportService[name]() }));

  return {
    summary: handler('summary', 'Summary report generated successfully.'),
    completed: handler('completed', 'Completed tasks report generated successfully.'),
    pending: handler('pending', 'Pending tasks report generated successfully.'),
    priority: handler('priority', 'Priority distribution report generated successfully.'),
    assignees: handler('assignees', 'Assignee report generated successfully.'),
    projects: handler('projects', 'Project report generated successfully.'),
    overdue: handler('overdue', 'Overdue tasks report generated successfully.'),
  };
}

module.exports = { createReportController };
