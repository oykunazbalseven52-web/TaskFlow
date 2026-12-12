// Keep storage tests isolated from the application data directory.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createStorage } = require('../src/utils/storage');

async function setup(testContext) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'taskflow-storage-'));
  testContext.after(() => fs.rm(dataDir, {
    recursive: true,
    force: true
  }));
  return {
    dir: dataDir,
    storage: createStorage(dataDir)
  };
}

test('missing collection is created as an empty JSON array', async testContext => {
  const {
    dir: dataDir,
    storage
  } = await setup(testContext);
  assert.deepEqual(await storage.readCollection('tasks'), []);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dataDir, 'tasks.json'), 'utf8')), []);
});

for (const rawContent of [ '{broken json', '{"not":"an array"}' ]) {
  test(`corrupt collection is rejected without changing bytes: ${rawContent}`, async testContext => {
    const {
      dir: dataDir,
      storage
    } = await setup(testContext);
    const filePath = path.join(dataDir, 'tasks.json');
    await fs.writeFile(filePath, rawContent);
    for (const action of [
      () => storage.readCollection('tasks'),
      () => storage.updateCollection('tasks', () => ({
        items: []
      }))
    ]) {
      await assert.rejects(action, {
        code: 'DATA_FILE_CORRUPTED',
        statusCode: 500
      });
      assert.equal(await fs.readFile(filePath, 'utf8'), rawContent);
    }
  });
}

test('50 concurrent updates retain every item and leave no temporary files', async testContext => {
  const {
    dir: dataDir,
    storage
  } = await setup(testContext);
  const results = await Promise.all(Array.from({
    length: 50
  }, (_, id) => storage.updateCollection('tasks', async items => ({
    items: [
      ...items,
      {
        id: id
      }
    ],
    result: id
  }))));
  assert.deepEqual(results, Array.from({
    length: 50
  }, (_, index) => index));
  assert.deepEqual(await storage.readCollection('tasks'), results.map(id => ({
    id: id
  })));
  assert.deepEqual(await fs.readdir(dataDir), [ 'tasks.json' ]);
});

test('queue recovers after a failed mutation', async testContext => {
  const {
    storage
  } = await setup(testContext);
  await assert.rejects(storage.updateCollection('tasks', () => {
    throw new Error('failed');
  }), /failed/);
  await storage.updateCollection('tasks', () => ({
    items: [ 1 ]
  }));
  assert.deepEqual(await storage.readCollection('tasks'), [ 1 ]);
});
