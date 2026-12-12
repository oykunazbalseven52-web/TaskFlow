const express = require('express');

function createReportRoutes(controller) {
  const router = express.Router();

  router.get('/summary', controller.summary);
  router.get('/completed', controller.completed);
  router.get('/pending', controller.pending);
  router.get('/priority', controller.priority);
  router.get('/assignees', controller.assignees);
  router.get('/projects', controller.projects);
  router.get('/overdue', controller.overdue);

  return router;
}

module.exports = { createReportRoutes };
