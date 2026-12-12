const express = require('express');
const config = require('./config/config');
const { createStorage } = require('./utils/storage');
const { sendSuccess } = require('./utils/response');
const { createLogger } = require('./middleware/logger');
const notFound = require('./middleware/notFound');
const { createErrorHandler } = require('./middleware/errorHandler');

const { createTaskService } = require('./services/taskService');
const { createProjectService } = require('./services/projectService');
const { createReportService } = require('./services/reportService');
const { createTaskController } = require('./controllers/taskController');
const { createProjectController } = require('./controllers/projectController');
const { createReportController } = require('./controllers/reportController');
const { createTaskRoutes } = require('./routes/taskRoutes');
const { createProjectRoutes } = require('./routes/projectRoutes');
const { createReportRoutes } = require('./routes/reportRoutes');

/**
 * Builds the Express application.
 * Options let tests use a temporary data directory and silence the logger.
 */
function createApp(options = {}) {
  const settings = { ...config, logEnabled: true, ...options };
  const storage = createStorage(settings.dataDir);

  const taskService = createTaskService(storage);
  const projectService = createProjectService(storage);
  const reportService = createReportService(storage);

  const app = express();
  app.disable('x-powered-by');

  app.use(
    createLogger({
      enabled: settings.logEnabled,
      toFile: settings.logToFile,
      logDir: settings.logDir,
      write: settings.logWrite,
    })
  );
  app.use(express.json({ limit: settings.bodyLimit }));

  app.get('/health', (req, res) => {
    sendSuccess(res, {
      message: 'TaskFlow API is running.',
      data: { status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() },
    });
  });

  app.use('/tasks', createTaskRoutes(createTaskController(taskService)));
  app.use('/projects', createProjectRoutes(createProjectController(projectService)));
  app.use('/reports', createReportRoutes(createReportController(reportService)));

  app.use(notFound);
  app.use(createErrorHandler({ env: settings.env }));

  return app;
}

module.exports = { createApp };
