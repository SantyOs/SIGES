import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import app from './app.mjs';

try {
  process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const port = Number(process.env.NOTIFICATIONS_PORT || 4100);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('NOTIFICATIONS_PORT debe ser un entero entre 1 y 65535.');
}

const hostname = process.env.NOTIFICATIONS_HOST || '127.0.0.1';
const server = serve({ fetch: app.fetch, hostname, port }, (address) => {
  console.log('Simulador disponible en http://' + hostname + ':' + address.port);
});

server.on('error', (error) => {
  console.error('No se pudo iniciar el simulador:', error.code || error.name);
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
