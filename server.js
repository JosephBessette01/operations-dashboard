/**
 * Equipment service ticket API. Database is the single source of truth.
 * Run from backend folder: node server.js (ensure .env with DATABASE_URL is in backend/ or project root)
 */
const path = require('path');
// Load .env from backend/ or backend/server/ (if present)
require('dotenv').config({ path: path.join(__dirname, '.env') });
if (!process.env.DATABASE_URL) {
  require('dotenv').config({ path: path.join(__dirname, 'server', '.env') });
}

const express = require('express');
const authRoutes = require('./routes/auth');
const ticketRoutes = require('./routes/tickets');

const app = express();
const PORT = process.env.PORT || 3020;

app.use(express.json());

// CORS: allow frontend origin if set (e.g. http://localhost:5500 or file-served origin)
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use('/api', authRoutes);
app.use('/api/tickets', ticketRoutes);

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// Serve frontend so fetch("/api/...") hits same origin
app.use(express.static(path.join(__dirname, '..', 'frontend', 'desktop')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
