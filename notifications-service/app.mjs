import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';

const priorities = new Set(['Baja', 'Media', 'Alta']);
const app = new Hono();
const invalid = (context) => context.json({ error: 'datos_invalidos' }, 400);
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

app.use('*', async (context, next) => {
  context.header('Cache-Control', 'no-store');
  await next();
});

app.post('/notificaciones', bodyLimit({ maxSize: 8192, onError: invalid }), async (context) => {
  const contentType = context.req.header('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') return invalid(context);

  let body;
  try {
    body = await context.req.json();
  } catch {
    return invalid(context);
  }

  if (!nonEmpty(body?.solicitud_id) || !nonEmpty(body?.titulo) || !priorities.has(body?.prioridad)) {
    return invalid(context);
  }
  return context.json({ id: 'NOT-' + randomUUID(), estado: 'recibida' }, 201);
});

app.notFound((context) => context.json({ error: 'ruta_no_encontrada' }, 404));

export default app;
