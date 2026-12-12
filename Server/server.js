require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const taskRoutes = require('./routes/TaskRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5500);

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/', (req, res) => {
  res.json({
    message: 'ToDoApp API running',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api/tasks', taskRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body contains invalid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  if (error.name === 'ValidationError') {
    const details = Object.values(error.errors).map((item) => item.message);
    return res.status(400).json({ error: 'Task validation failed.', details });
  }
  if (error.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }

  console.error('Unhandled API error:', error);
  return res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  if (!process.env.MONGO_URL) {
    throw new Error('MONGO_URL is required. Set it in Server/.env before starting the API.');
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Connected to database: ${mongoose.connection.name}`);
  return app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Unable to start API:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };