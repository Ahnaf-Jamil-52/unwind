import { Hono } from 'hono';

// Placeholder until the real endpoints land (owner: Ahnaf, plan.md section 7.9).
// The client falls back to its built-in mock while these return 501.
export const api = new Hono();

api.all('/*', (c) => c.json({ status: 'error', message: 'not implemented yet' }, 501));
