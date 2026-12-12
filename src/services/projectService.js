const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { ACTIVE_STATUSES } = require('../config/constants');
const { filterTasks, sortTasks, paginate } = require('./taskService');

const COLLECTION = 'projects';

function createProjectService(storage) {
  function notFound(id) {
    return new AppError(404, 'PROJECT_NOT_FOUND', `Project with id "${id}" not found.`);
  }

  function ensureUniqueName(projects, name, ignoreId) {
    const lower = name.trim().toLowerCase();
    if (projects.some((p) => p.id !== ignoreId && p.name.toLowerCase() === lower)) {
      throw new AppError(409, 'PROJECT_NAME_EXISTS', `A project named "${name.trim()}" already exists.`);
    }
  }

  async function listProjects() {
    return storage.readCollection(COLLECTION);
  }

  async function getProjectById(id) {
    const projects = await storage.readCollection(COLLECTION);
    const project = projects.find((p) => p.id === id);
    if (!project) throw notFound(id);
    return project;
  }

  async function createProject(input) {
    return storage.updateCollection(COLLECTION, (projects) => {
      ensureUniqueName(projects, input.name);
      const now = new Date().toISOString();
      const project = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        description: (input.description || '').trim(),
        status: input.status || 'active',
        createdAt: now,
        updatedAt: now,
      };
      return { items: [...projects, project], result: project };
    });
  }

  async function updateProject(id, changes) {
    return storage.updateCollection(COLLECTION, (projects) => {
      const index = projects.findIndex((p) => p.id === id);
      if (index === -1) throw notFound(id);
      if (changes.name !== undefined) ensureUniqueName(projects, changes.name, id);

      const updated = { ...projects[index] };
      if (changes.name !== undefined) updated.name = changes.name.trim();
      if (changes.description !== undefined) updated.description = changes.description.trim();
      if (changes.status !== undefined) updated.status = changes.status;
      updated.updatedAt = new Date().toISOString();

      const items = [...projects];
      items[index] = updated;
      return { items, result: updated };
    });
  }

  /**
   * Deletes a project. Refuses (409) while it still has active tasks.
   * Finished tasks of the project are kept but unlinked (projectId = null).
   *
   * Lock order: this is the only place that waits on two files, always
   * projects -> tasks. The task service never holds the tasks queue while
   * reading projects, so the two queues cannot wait on each other (no deadlock).
   * Trade-off: a task create/update checks its projectId just before entering
   * the tasks queue, so a project deleted in that tiny window could leave a
   * dangling projectId. Acceptable for this single-user demo; documented.
   */
  async function deleteProject(id) {
    return storage.updateCollection(COLLECTION, async (projects) => {
      if (!projects.some((p) => p.id === id)) throw notFound(id);

      const unlinkedTasks = await storage.updateCollection('tasks', (tasks) => {
        const activeCount = tasks.filter((t) => t.projectId === id && ACTIVE_STATUSES.includes(t.status)).length;
        if (activeCount > 0) {
          throw new AppError(
            409,
            'PROJECT_HAS_ACTIVE_TASKS',
            `Project has ${activeCount} active task(s). Complete, cancel or move them before deleting the project.`
          );
        }
        let count = 0;
        const items = tasks.map((t) => {
          if (t.projectId !== id) return t;
          count += 1;
          return { ...t, projectId: null, updatedAt: new Date().toISOString() };
        });
        return { items, result: count };
      });

      return { items: projects.filter((p) => p.id !== id), result: { id, unlinkedTasks } };
    });
  }

  async function getProjectTasks(id, query = {}) {
    await getProjectById(id);
    const tasks = await storage.readCollection('tasks');
    const projectTasks = filterTasks(tasks, { ...query, projectId: id });
    return paginate(sortTasks(projectTasks, query.sort, query.order), query.page, query.limit);
  }

  return { listProjects, getProjectById, createProject, updateProject, deleteProject, getProjectTasks };
}

module.exports = { createProjectService };
