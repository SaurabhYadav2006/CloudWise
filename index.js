import express from 'express';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { recommend, SERVICE_RULES, DEPLOYMENT_RULES } from './recommend.js';
import { neon } from '@neondatabase/serverless';
import { estimate, validate } from './engine.js';

const app = express();
const page = readFileSync(new URL('./public/index.html', import.meta.url), 'utf8');
const analyse = (input) => {
  const result = estimate(input);
  return { ...result, recommendation: recommend(input, result) };
};

// Creates the table on first use.
async function db() {
  const sql = neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS scenarios (
    id text PRIMARY KEY, name text NOT NULL, input jsonb NOT NULL,
    created_at timestamptz DEFAULT now())`;
  return sql;
}
app.use(express.json());
// Used on your laptop. On Vercel, the public folder is served automatically.
app.use(express.static(path.join(process.cwd(), 'public')));

// Shows the app is live and which commit it was built from.
app.get('/health', (req, res) => {
  res.json({
    roll_no: process.env.ROLL_NO || 'not-set',
    problem: 2,
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7),
  });
});

// Temporary: checks that the backend can reach Neon.
app.get('/api/db-check', async (req, res) => {
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`SELECT 1`;
    res.json({ database: 'connected' });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ database: 'not connected' });
  }
});

app.post('/api/estimate', (req, res) => {
  const errors = validate(req.body);
  if (errors.length) return res.status(400).json({ errors });
  res.json(analyse(req.body));
});

app.get('/api/rules', (req, res) => {
  const pick = ({ model, rule }) => ({ model, rule });
  res.json({ service: SERVICE_RULES.map(pick), deployment: DEPLOYMENT_RULES.map(pick) });
});

app.post('/api/scenarios', async (req, res) => {
  const errors = validate(req.body);
  const name = String(req.body?.name ?? '').trim().slice(0, 60);
  if (!name) errors.push('name is required');
  if (errors.length) return res.status(400).json({ errors });
  const sql = await db();
  const id = randomUUID();
  await sql`INSERT INTO scenarios (id, name, input) VALUES (${id}, ${name}, ${JSON.stringify(req.body)})`;
  res.status(201).json({ id, url: `/scenario/${id}` });
});

app.get('/api/scenarios', async (req, res) => {
  const sql = await db();
  res.json(await sql`SELECT id, name FROM scenarios ORDER BY created_at DESC LIMIT 100`);
});

app.get('/api/scenarios/:id', async (req, res) => {
  const sql = await db();
  const [row] = await sql`SELECT id, name, input FROM scenarios WHERE id = ${req.params.id}`;
  if (!row) return res.status(404).json({ errors: ['Scenario not found'] });
  res.json({ ...row, result: analyse(row.input) });
});

// One HTML page; app.js decides what to show from the URL.
app.get(['/', '/scenario/:id', '/compare', '/rules'], (req, res) => res.type('html').send(page));

// Broken JSON gets a clear message instead of an HTML error page.
app.use((error, req, res, next) => {
  const status = error.status || 500;
  res.status(status).json({ errors: [status === 400 ? 'Invalid JSON' : 'Server error'] });
});

// Vercel runs the exported app itself; locally we start a server.
if (!process.env.VERCEL) {
  app.listen(3000, () => console.log('Running on http://localhost:3000'));
}

export default app;
