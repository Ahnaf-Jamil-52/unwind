import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { context, createServer, getServerPort } from '@devvit/web/server';
import { api } from './routes/api';
import { menu } from './routes/menu';
import { scheduler } from './routes/scheduler';
import { triggers } from './routes/triggers';

const app = new Hono();
const internal = new Hono();

// One line per request in `devvit logs` (method, path, status, time, user), for QA and timing.
app.use('*', async (c, next) => {
  const t = Date.now();
  await next();
  console.log(
    `[req] ${c.req.method} ${c.req.path} ${c.res.status} ${Date.now() - t}ms ${context.username ?? (context.userId ? `uid:${context.userId}` : 'guest')}`
  );
});

internal.route('/menu', menu);
internal.route('/triggers', triggers);
internal.route('/scheduler', scheduler);

app.route('/api', api);
app.route('/internal', internal);

app.onError((err, c) => {
  console.error(`${c.req.method} ${c.req.path} failed`, err);
  return c.json({ status: 'error', message: 'Something went wrong' }, 500);
});

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
