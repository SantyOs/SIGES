import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const require = createRequire(import.meta.url);
const { start } = require('../../server/app');
const { seed } = require('../../server/lib/seed');
const entry = fileURLToPath(new URL('../index.mjs', import.meta.url));
const toolName = 'listar_solicitudes_pendientes';

async function freePort() {
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const { port } = reservation.address();
  await new Promise((resolve, reject) => reservation.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function connect(t, { origin, email, password }) {
  const client = new Client({ name: 'siges-mcp-tests', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [entry],
    env: { MCP_SIGES_URL: origin, DEMO_EMAIL: email, DEMO_PASSWORD: password },
  });
  t.after(() => client.close());
  await client.connect(transport);
  return client;
}

test('cliente MCP real por stdio: filtra, autentica y devuelve solo datos de lectura', async (t) => {
  const port = await freePort();
  const origin = 'http://127.0.0.1:' + port;
  const demoEmail = 'pruebas-mcp@siges.test';
  const demoPassword = randomBytes(24).toString('base64url');
  const app = await start({ databasePath: ':memory:', port, origins: [origin], secureCookie: false });
  t.after(() => app.close());
  await seed(app.db, { demoEmail, demoPassword });
  assert.equal((await fetch(origin + '/api/solicitudes?estado=Pendiente')).status, 401);

  const account = { origin, email: demoEmail, password: demoPassword };
  const client = await connect(t, account);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), [toolName]);
  assert.equal(tools[0].annotations.readOnlyHint, true);

  const result = await client.callTool({ name: toolName, arguments: {} });
  assert.notEqual(result.isError, true);
  const data = result.structuredContent;
  assert.equal(data.total, 3);
  assert.equal(data.total, data.solicitudes.length);
  for (const item of data.solicitudes) {
    assert.equal(item.estado, 'Pendiente');
    assert.deepEqual(Object.keys(item).sort(), ['area', 'estado', 'id', 'prioridad', 'titulo']);
  }
  assert.deepEqual(data.solicitudes.map(({ id }) => id).sort(), ['SOL-DEMO-001', 'SOL-DEMO-002', 'SOL-DEMO-005']);
  assert.equal(app.db.prepare('SELECT count(*) AS count FROM sessions').get().count, 0);
  t.diagnostic(JSON.stringify({ herramienta: toolName, total: data.total, ids: data.solicitudes.map(({id}) => id).sort() }));

  const invalidArgs = await client.callTool({ name: toolName, arguments: { estado: 'Resuelta' } });
  assert.equal(invalidArgs.isError, true);

  const invalidClient = await connect(t, { ...account, password: 'incorrecta' });
  const denied = await invalidClient.callTool({ name: toolName, arguments: {} });
  assert.equal(denied.isError, true);
  assert.match(denied.content[0].text, /rechazó las credenciales/);
  assert.equal(denied.structuredContent, undefined);
  t.diagnostic(denied.content[0].text);

  const missingCredentials = await connect(t, { ...account, password: '' });
  const missing = await missingCredentials.callTool({ name: toolName, arguments: {} });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /Configura DEMO_EMAIL y DEMO_PASSWORD/);

  app.db.prepare("UPDATE solicitudes SET estado = 'Resuelta' WHERE estado = 'Pendiente'").run();
  const empty = await client.callTool({ name: toolName, arguments: {} });
  assert.deepEqual(empty.structuredContent, { total: 0, solicitudes: [] });
  assert.match(empty.content[0].text, /No hay solicitudes pendientes/);
});

test('el MCP rechaza un destino fuera de loopback', async (t) => {
  const client = await connect(t, {
    origin: 'http://192.0.2.10:1337',
    email: 'pruebas-mcp@siges.test',
    password: randomBytes(24).toString('base64url'),
  });
  const result = await client.callTool({ name: toolName, arguments: {} });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /origen HTTP de SIGES en 127\.0\.0\.1/);
});
