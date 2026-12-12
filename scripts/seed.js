/**
 * Loads demo data: 4 projects, 28 tasks, 5 assignees.
 *
 * Safe by default: if tasks.json or projects.json already contain records,
 * nothing is changed. Use "npm run seed -- --force" to replace them; the old
 * files are first copied to data/backups/.
 */
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const config = require('../src/config/config');

const DAY_MS = 24 * 60 * 60 * 1000;
const force = process.argv.includes('--force');

// Date relative to today (negative = past). Returns ISO string at 17:00 UTC.
function daysFromNow(days) {
  const date = new Date(Date.now() + days * DAY_MS);
  date.setUTCHours(17, 0, 0, 0);
  return date.toISOString();
}

const projectDefs = [
  { key: 'web', name: 'Website Redesign', description: 'Redesign of the public company website.', status: 'active' },
  { key: 'mobile', name: 'Mobile App v2', description: 'Second major release of the mobile application.', status: 'active' },
  { key: 'api', name: 'Payment API Integration', description: 'Integrate a payment provider into the backend (sandbox only).', status: 'on_hold' },
  { key: 'infra', name: 'Infrastructure Upgrade', description: 'Upgrade CI/CD pipeline and monitoring.', status: 'completed' },
];

// [title, description, status, priority, assignee, project key, due (days from now) | null, created (days ago)]
const taskDefs = [
  ['Design new landing page', 'Create wireframes and mockups for the landing page.', 'completed', 'high', 'Alex', 'web', -10, 30],
  ['Implement responsive navbar', 'Build a responsive navigation bar component.', 'in_progress', 'medium', 'Maria', 'web', 3, 20],
  ['Optimize images', 'Compress and convert images to modern formats.', 'pending', 'low', 'John', 'web', 14, 18],
  ['SEO audit', 'Review meta tags and page structure for SEO.', 'pending', 'medium', 'Elif', 'web', -2, 25],
  ['Write backend API for contact form', 'Backend endpoint that stores contact form messages.', 'pending', 'high', 'Kenji', 'web', -5, 22],
  ['Accessibility review', 'Check colour contrast and keyboard navigation.', 'cancelled', 'medium', 'Maria', 'web', -1, 28],
  ['Set up push notifications', 'Configure push notifications for iOS and Android.', 'in_progress', 'urgent', 'Kenji', 'mobile', 2, 15],
  ['Offline mode', 'Cache data locally so the app works without internet.', 'pending', 'high', 'Alex', 'mobile', 21, 12],
  ['Fix login crash on Android', 'App crashes on login on some Android devices.', 'completed', 'urgent', 'John', 'mobile', -7, 14],
  ['Dark theme support', 'Add a dark colour theme to the app.', 'pending', 'low', 'Elif', 'mobile', null, 10],
  ['App store screenshots', 'Prepare screenshots for the store listing.', 'pending', 'medium', 'Maria', 'mobile', 30, 5],
  ['Profile screen redesign', 'Refresh the user profile screen layout.', 'in_progress', 'medium', 'Alex', 'mobile', -3, 16],
  ['Backend endpoint for user settings', 'REST endpoint to read and update user settings.', 'completed', 'high', 'Kenji', 'mobile', -4, 20],
  ['Research payment providers', 'Compare sandbox features of payment providers.', 'completed', 'medium', 'Elif', 'api', -20, 40],
  ['Design payment data model', 'Model orders, payments and refunds.', 'pending', 'high', 'John', 'api', -8, 35],
  ['Webhook handler', 'Handle provider webhooks for payment status.', 'pending', 'urgent', 'Kenji', 'api', 7, 30],
  ['Payment error handling', 'Map provider errors to API error codes.', 'cancelled', 'medium', 'Maria', 'api', null, 33],
  ['Migrate CI to new runners', 'Move build pipeline to faster runners.', 'completed', 'high', 'John', 'infra', -15, 45],
  ['Set up monitoring dashboards', 'Dashboards for latency and error rates.', 'completed', 'medium', 'Elif', 'infra', -12, 42],
  ['Configure log rotation', 'Rotate and archive application logs.', 'completed', 'low', 'Alex', 'infra', -9, 40],
  ['Document deployment process', 'Write a step-by-step deployment guide.', 'completed', 'medium', 'Maria', 'infra', -6, 38],
  ['Team onboarding guide', 'Guide for new backend developers.', 'pending', 'low', 'Elif', null, 10, 8],
  ['Quarterly planning meeting notes', 'Summarise decisions from planning meeting.', 'completed', 'low', 'Alex', null, -11, 13],
  ['Update dependencies', 'Update npm packages and check for vulnerabilities.', 'in_progress', 'high', 'John', null, 1, 6],
  ['Code review guidelines', 'Write team guidelines for code review.', 'pending', 'medium', 'Kenji', null, null, 4],
  ['Backend performance testing', 'Load test main API endpoints.', 'pending', 'urgent', 'Maria', null, 5, 3],
  ['Security checklist', 'Create a security checklist for releases.', 'in_progress', 'high', 'Elif', null, -1, 9],
  ['Clean up old feature flags', 'Remove unused feature flags from the codebase.', 'pending', 'low', 'John', null, 45, 2],
];

async function readArray(file) {
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    return null; // corrupted
  }
}

async function main() {
  const tasksFile = path.join(config.dataDir, 'tasks.json');
  const projectsFile = path.join(config.dataDir, 'projects.json');
  await fs.mkdir(config.dataDir, { recursive: true });

  const existingTasks = await readArray(tasksFile);
  const existingProjects = await readArray(projectsFile);
  const hasData = !existingTasks || !existingProjects || existingTasks.length > 0 || existingProjects.length > 0;

  if (hasData && !force) {
    console.log('Data files already contain records (or are not valid JSON arrays). Nothing was changed.');
    console.log('Run "npm run seed -- --force" to replace them (a backup is created first).');
    return;
  }

  if (hasData) {
    const backupDir = path.join(config.dataDir, 'backups', new Date().toISOString().replace(/[:.]/g, '-'));
    await fs.mkdir(backupDir, { recursive: true });
    for (const file of [tasksFile, projectsFile]) {
      await fs.copyFile(file, path.join(backupDir, path.basename(file))).catch(() => {});
    }
    console.log(`Existing data backed up to ${backupDir}`);
  }

  const projectIds = {};
  const projects = projectDefs.map(({ key, name, description, status }, i) => {
    const createdAt = daysFromNow(-60 + i);
    const project = { id: crypto.randomUUID(), name, description, status, createdAt, updatedAt: createdAt };
    projectIds[key] = project.id;
    return project;
  });

  const tasks = taskDefs.map(([title, description, status, priority, assignee, projectKey, due, createdAgo]) => {
    const createdAt = daysFromNow(-createdAgo);
    const completedAt = status === 'completed' ? daysFromNow(-Math.max(0, createdAgo - 3)) : null;
    return {
      id: crypto.randomUUID(),
      title,
      description,
      status,
      priority,
      assignee,
      projectId: projectKey ? projectIds[projectKey] : null,
      dueDate: due === null ? null : daysFromNow(due),
      createdAt,
      updatedAt: completedAt || createdAt,
      completedAt,
    };
  });

  // Plain writes are fine here: the seed runs offline, never alongside the server.
  await fs.writeFile(projectsFile, JSON.stringify(projects, null, 2) + '\n');
  await fs.writeFile(tasksFile, JSON.stringify(tasks, null, 2) + '\n');
  console.log(`Seeded ${projects.length} projects and ${tasks.length} tasks into ${config.dataDir}`);
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
});
