const express = require('express');
const mongoose = require('mongoose');
const Task = require('../model/task');

const router = express.Router();
const allowedFields = new Set(['title', 'description', 'isCompleted', 'dueDate']);
const objectIdPattern = /^[a-f\d]{24}$/i;

function invalidRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validateTaskInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalidRequest('Request body must be a JSON object.');
  }

  const unknownFields = Object.keys(body).filter((field) => !allowedFields.has(field));
  if (unknownFields.length) {
    throw invalidRequest(`Unknown task field: ${unknownFields.join(', ')}.`);
  }

  const values = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 100) {
      throw invalidRequest('Title is required and must be 100 characters or fewer.');
    }
    values.title = body.title.trim();
  } else if (!partial) {
    throw invalidRequest('Title is required.');
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.trim().length > 1000) {
      throw invalidRequest('Description must be a string of 1000 characters or fewer.');
    }
    values.description = body.description.trim();
  }

  if (body.isCompleted !== undefined) {
    if (typeof body.isCompleted !== 'boolean') {
      throw invalidRequest('isCompleted must be a boolean.');
    }
    values.isCompleted = body.isCompleted;
  }

  if (body.dueDate !== undefined) {
    if (body.dueDate === null) {
      values.dueDate = null;
    } else if (typeof body.dueDate === 'string' && !Number.isNaN(Date.parse(body.dueDate))) {
      values.dueDate = new Date(body.dueDate);
    } else {
      throw invalidRequest('dueDate must be a valid date string or null.');
    }
  }

  if (partial && Object.keys(values).length === 0) {
    throw invalidRequest('Provide at least one task field to update.');
  }

  return values;
}

function validateId(id) {
  if (!objectIdPattern.test(id) || !mongoose.Types.ObjectId.isValid(id)) {
    return false;
  }
  return true;
}

function notFound(res) {
  return res.status(404).json({ error: 'Task not found.' });
}

router.post('/', async (req, res, next) => {
  try {
    const values = validateTaskInput(req.body);
    const task = await Task.create(values);
    return res.status(201).json(task);
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    const completionFilters = [];

    if (req.query.status !== undefined) {
      const statuses = new Map([
        ['active', false],
        ['completed', true],
        ['incomplete', false],
      ]);
      if (typeof req.query.status !== 'string' || !statuses.has(req.query.status)) {
        throw invalidRequest('The status filter must be active, completed, or incomplete.');
      }
      completionFilters.push(statuses.get(req.query.status));
    }

    for (const name of ['completed', 'isCompleted']) {
      const value = req.query[name];
      if (value !== undefined) {
        if (typeof value !== 'string' || !['true', 'false'].includes(value)) {
          throw invalidRequest(`The ${name} filter must be true or false.`);
        }
        completionFilters.push(value === 'true');
      }
    }

    if (new Set(completionFilters).size > 1) {
      throw invalidRequest('Completion filters cannot request conflicting values.');
    }
    if (completionFilters.length) {
      filter.isCompleted = completionFilters[0];
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(tasks);
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) return notFound(res);
    const task = await Task.findById(req.params.id);
    if (!task) return notFound(res);
    return res.status(200).json(task);
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) return notFound(res);

    const values = validateTaskInput(req.body);
    const replacement = {
      title: values.title,
      description: values.description === undefined ? '' : values.description,
      isCompleted: values.isCompleted === undefined ? false : values.isCompleted,
      dueDate: values.dueDate === undefined ? null : values.dueDate,
    };
    const task = await Task.findByIdAndUpdate(req.params.id, replacement, {
      new: true,
      runValidators: true,
    });
    if (!task) return notFound(res);
    return res.status(200).json(task);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) return notFound(res);

    const values = validateTaskInput(req.body, { partial: true });
    const task = await Task.findByIdAndUpdate(req.params.id, { $set: values }, {
      new: true,
      runValidators: true,
    });
    if (!task) return notFound(res);
    return res.status(200).json(task);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!validateId(req.params.id)) return notFound(res);
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return notFound(res);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
