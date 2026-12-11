import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createAdminRouter } from './admin/routes.js';
import { createAuthRouter } from './auth/routes.js';
import { createDashboardRouter } from './dashboard/routes.js';
import { createDatabasePool } from './db.js';
import { createEventsRouter } from './events/routes.js';
import { createPublicRouter } from './public/routes.js';

const port = Number(process.env.PORT || 3000);
const onRender = process.env.RENDER === 'true';
const host = process.env.HOST || (onRender ? '0.0.0.0' : '127.0.0.1');

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const database = createDatabasePool(process.env.DATABASE_URL);
const app = express();

app.disable('x-powered-by');
if (onRender) app.set('trust proxy', 1);
app.use('/api/admin', createAdminRouter(database));
app.use('/api/auth', createAuthRouter(database));
app.use('/api/dashboard', createDashboardRouter(database));
app.use('/api/events', createEventsRouter(database));
app.use('/api/public', createPublicRouter(database));

app.get('/api/health/live', (_request, response) => {
  response.json({ status: 'ok' });
});

app.get('/api/health', async (_request, response) => {
  response.set('Cache-Control', 'no-store');

  if (!database) {
    return response.status(503).json({ status: 'degraded', database: 'unconfigured' });
  }

  try {
    await database.query('SELECT 1');
    return response.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Database health check failed.', error.code ?? error.name);
    return response.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

const server = app.listen(port, host, () => {
  console.log(`API listening on ${host}:${port}`);
});

const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (process.env.NODE_ENV === 'production' && existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_request, response) => {
    response.sendFile(resolve(clientDist, 'index.html'));
  });
}

function shutdown() {
  server.close(() => {
    void database?.end();
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
