import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readTestAccount } from './demo-account.mjs';

const demo = readTestAccount();

const require = createRequire(import.meta.url);
const { start } = require('../../server/app');
const { seed } = require('../../server/lib/seed');
const directory = mkdtempSync(path.join(tmpdir(), 'siges-e2e-'));
const port = Number(process.env.SIGES_TEST_PORT || 17337);
const notificationPort = Number(process.env.SIGES_TEST_NOTIFICATION_PORT || 17410);
const app = await start({
  databasePath: path.join(directory, 'siges.sqlite'), port,
  origins: ['http://127.0.0.1:' + port],
  notificationUrl: 'http://127.0.0.1:' + notificationPort,
  secureCookie: false,
});
await seed(app.db, { demoEmail: demo.email, demoPassword: demo.password });
console.log('Entorno de pruebas disponible en http://127.0.0.1:' + port);
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  await app.close();
  rmSync(directory, { recursive: true, force: true });
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.once(signal, stop);
