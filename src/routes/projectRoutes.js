const express = require('express');
const v = require('../middleware/validation');

function createProjectRoutes(controller) {
  const router = express.Router();

  router.get('/', controller.list);
  router.post('/', v.validateProjectCreate, controller.create);
  router.get('/:id/tasks', v.validateSubListQuery('projectId'), controller.listTasks);
  router.get('/:id', controller.getById);
  router.put('/:id', v.validateProjectUpdate, controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

module.exports = { createProjectRoutes };
