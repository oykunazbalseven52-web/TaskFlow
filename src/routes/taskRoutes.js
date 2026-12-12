const express = require('express');
const v = require('../middleware/validation');

function createTaskRoutes(controller) {
  const router = express.Router();

  // Specific paths must be registered before "/:id", otherwise
  // "/tasks/search" would be treated as a task with id "search".
  router.get('/search', v.validateSearchQuery, controller.search);
  router.get('/assignee/:assignee', v.validateSubListQuery('assignee'), controller.listByAssignee);

  router.get('/', v.validateTaskQuery, controller.list);
  router.post('/', v.validateTaskCreate, controller.create);
  router.get('/:id', controller.getById);
  router.put('/:id', v.validateTaskUpdate, controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

module.exports = { createTaskRoutes };
