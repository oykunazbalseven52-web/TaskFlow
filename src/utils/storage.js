const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const AppError = require('./AppError');

/**
 * Creates a small JSON-file storage bound to one data directory.
 *
 * - Each collection is stored as an array in "<name>.json".
 * - Missing files are created with "[]".
 * - Corrupted files are never reset: an error is raised instead.
 * - All changes to a file run one after another (a queue per file), and
 *   each write goes to a temporary file that is then renamed over the
 *   original, so a crash never leaves a half-written file.
 */
function createStorage(dataDir) {
  const queues = new Map(); // collection name -> promise of last queued job

  function filePath(name) {
    return path.join(dataDir, `${name}.json`);
  }

  async function ensureFile(name) {
    await fs.mkdir(dataDir, { recursive: true });
    try {
      // "wx" fails if the file already exists, so existing data is never touched.
      await fs.writeFile(filePath(name), '[]\n', { flag: 'wx' });
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
  }

  async function read(name) {
    await ensureFile(name);
    const raw = await fs.readFile(filePath(name), 'utf8');
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new AppError(500, 'DATA_FILE_CORRUPTED', `Data file "${name}.json" contains invalid JSON.`);
    }
    if (!Array.isArray(parsed)) {
      throw new AppError(500, 'DATA_FILE_CORRUPTED', `Data file "${name}.json" must contain a JSON array.`);
    }
    return parsed;
  }

  async function write(name, items) {
    const target = filePath(name);
    const tempFile = `${target}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      await fs.writeFile(tempFile, JSON.stringify(items, null, 2) + '\n', 'utf8');
      await fs.rename(tempFile, target);
    } catch (err) {
      await fs.rm(tempFile, { force: true });
      throw err;
    }
  }

  // Runs "job" after every job already queued for the same file.
  function enqueue(name, job) {
    const previous = queues.get(name) || Promise.resolve();
    const next = previous.then(job, job);
    // Keep the chain alive even if this job fails.
    queues.set(name, next.catch(() => {}));
    return next;
  }

  return {
    // Reads wait for queued writes so they always see the latest data.
    readCollection(name) {
      return enqueue(name, () => read(name));
    },

    /**
     * Atomically reads, changes and saves a collection.
     * "mutate" receives the current array and returns { items, result }.
     * The new items are saved and "result" is returned to the caller.
     */
    updateCollection(name, mutate) {
      return enqueue(name, async () => {
        const items = await read(name);
        const { items: newItems, result } = await mutate(items);
        await write(name, newItems);
        return result;
      });
    },
  };
}

module.exports = { createStorage };
