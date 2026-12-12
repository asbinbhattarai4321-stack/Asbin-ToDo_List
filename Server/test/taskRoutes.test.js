const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { app } = require('../server');
const Task = require('../model/task');

const taskId = '0123456789abcdef01234567';
const task = {
  id: taskId,
  title: 'Test task',
  description: '',
  isCompleted: false,
  dueDate: null,
};
const originalMethods = {
  create: Task.create,
  find: Task.find,
  findById: Task.findById,
  findByIdAndUpdate: Task.findByIdAndUpdate,
  findByIdAndDelete: Task.findByIdAndDelete,
};
let server;
let baseUrl;

before(async () => {
  Task.create = async () => task;
  Task.find = () => ({ sort: async () => [task] });
  Task.findById = async () => task;
  Task.findByIdAndUpdate = async () => task;
  Task.findByIdAndDelete = async () => task;

  server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  Object.assign(Task, originalMethods);
});

test('health endpoint reports API status without exposing connection details', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    message: 'ToDoApp API running',
    database: 'disconnected',
  });
});

test('stores tasks in the required MongoDB collection', () => {
  assert.equal(Task.collection.collectionName, 'task');
});

test('creates a task and trims its title', async () => {
  let created;
  Task.create = async (values) => {
    created = values;
    return task;
  };

  const response = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: '  Test task  ' }),
  });

  assert.equal(response.status, 201);
  assert.equal(created.title, 'Test task');
});

test('rejects invalid create input before database access', async () => {
  Task.create = async () => {
    throw new Error('Create should not be called for invalid input.');
  };
  const response = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: '   ' }),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Title is required/);
});

test('lists tasks and supports completed filtering', async () => {
  let filter;
  Task.find = (query) => {
    filter = query;
    return { sort: async () => [task] };
  };
  const response = await fetch(`${baseUrl}/api/tasks?completed=true`);

  assert.equal(response.status, 200);
  assert.deepEqual(filter, { isCompleted: true });
  assert.equal((await response.json()).length, 1);
});

test('supports active, completed, and incomplete status filters', async () => {
  const filters = [];
  Task.find = (query) => {
    filters.push(query);
    return { sort: async () => [] };
  };

  for (const status of ['active', 'completed', 'incomplete']) {
    const response = await fetch(`${baseUrl}/api/tasks?status=${status}`);
    assert.equal(response.status, 200);
  }

  assert.deepEqual(filters, [
    { isCompleted: false },
    { isCompleted: true },
    { isCompleted: false },
  ]);
});

test('reads an individual task and returns not found for an invalid id', async () => {
  const found = await fetch(`${baseUrl}/api/tasks/${taskId}`);
  const missing = await fetch(`${baseUrl}/api/tasks/not-an-id`);

  assert.equal(found.status, 200);
  assert.equal((await found.json()).id, taskId);
  assert.equal(missing.status, 404);
});

test('patches only the provided fields', async () => {
  let update;
  Task.findByIdAndUpdate = async (_id, values, options) => {
    update = { values, options };
    return task;
  };
  const response = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCompleted: true }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(update.values, { $set: { isCompleted: true } });
  assert.equal(update.options.new, true);
});

test('replaces a task with PUT and deletes it with no-content response', async () => {
  let replacement;
  Task.findByIdAndUpdate = async (_id, values) => {
    replacement = values;
    return task;
  };
  const updated = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Replacement' }),
  });
  const deleted = await fetch(`${baseUrl}/api/tasks/${taskId}`, { method: 'DELETE' });

  assert.equal(updated.status, 200);
  assert.deepEqual(replacement, {
    title: 'Replacement',
    description: '',
    isCompleted: false,
    dueDate: null,
  });
  assert.equal(deleted.status, 204);
});

test('returns clean JSON errors for malformed JSON and unexpected database failures', async () => {
  const malformed = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  const originalError = console.error;
  let failed;
  console.error = () => {};
  Task.find = () => ({
    sort: async () => {
      throw new Error('private database details');
    },
  });
  try {
    failed = await fetch(`${baseUrl}/api/tasks`);
  } finally {
    console.error = originalError;
  }

  assert.equal(malformed.status, 400);
  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), { error: 'Internal server error.' });
});
