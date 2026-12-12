const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcrypt');
const { validateRequest, validateFilters, simulateAnalysis } = require('../lib/domain');
const { openDb, migrate, requests } = require('../lib/db');
const { seed } = require('../lib/seed');
const { notify } = require('../lib/notification');
const { start } = require('../app');

const sample = { titulo: 'Revisar portal', descripcion: 'Solicitud ficticia', area: 'Tecnología', prioridad: 'Alta', estado: 'Pendiente' };
const demo = { demoEmail: 'demo-test@siges.test', demoPassword: randomBytes(24).toString('base64url') };

test('valida campos obligatorios, tamaño, catálogo y filtros', () => {
  assert.deepEqual(validateRequest({ ...sample, titulo: '  Revisar portal   ' }), sample);
  assert.deepEqual(validateRequest({ estado: 'Resuelta' }, true), { estado: 'Resuelta' });
  assert.throws(() => validateRequest({ ...sample, titulo: 'a'.repeat(121), descripcion: ' ', area: 'Otra' }),
    { status: 400, fields: { titulo: 'Escribe entre 1 y 120 caracteres.', descripcion: 'Escribe entre 1 y 4000 caracteres.', area: 'Selecciona una opción válida.' } });
  assert.throws(() => validateFilters({ estado: ['Pendiente', 'Resuelta'] }), { status: 400 });
  assert.equal(simulateAnalysis(sample).prioridad, 'Alta');
});

test('seed repetible, bcrypt, persistencia y reversión si falla el análisis', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'siges-unit-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'test.sqlite');
  const db = openDb(filename);
  try {
    migrate(db); migrate(db);
    await seed(db, demo); await seed(db, demo);
    const user = db.prepare('SELECT * FROM users').get();
    assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, 1);
    assert.match(user.password_hash, /^\$2[ab]\$12\$/);
    assert.ok(await bcrypt.compare(demo.demoPassword, user.password_hash));
    const broken = requests(db, () => ({ area: 'inválida' }));
    assert.throws(() => broken.create(sample, user.id, { id: 'SOL-ROLLBACK' }));
    assert.equal(broken.get('SOL-ROLLBACK'), null);
    assert.equal(broken.list({}).solicitudes.length, 5);
    requests(db).create(sample, user.id, { id: 'SOL-PERSIST' });
  } finally { db.close(); }

  const reopened = openDb(filename);
  try {
    const store = requests(reopened);
    assert.equal(store.get('SOL-PERSIST').analisis.area, 'Tecnología');
    store.update('SOL-PERSIST', { prioridad: 'Baja' });
    assert.equal(store.get('SOL-PERSIST').analisis.prioridad, 'Alta');
    assert.ok(store.remove('SOL-PERSIST'));
    assert.equal(reopened.prepare('SELECT * FROM analisis WHERE solicitud_id = ?').get('SOL-PERSIST'), undefined);
  } finally { reopened.close(); }
});

test('el cliente de notificaciones cumple el contrato y maneja fallos', async () => {
  const address = 'http://127.0.0.1:4100';
  const request = { id: 'SOL-TEST', ...sample };
  const received = { id: 'NOT-TEST', estado: 'recibida' };
  assert.deepEqual(await notify(request, address, { fetchImpl: async (url, options) => {
    assert.equal(url.href, address + '/notificaciones');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(options.body), {
      solicitud_id: request.id, titulo: request.titulo, prioridad: request.prioridad,
    });
    return Response.json(received, { status: 201 });
  } }), received);
  await assert.rejects(notify(request, address, {
    fetchImpl: async () => { throw new Error('Conexión rechazada'); },
  }), { status: 502 });

  const slow = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  const timer = setTimeout(() => {}, 1000);
  try { await assert.rejects(notify(request, address, { fetchImpl: slow, timeoutMs: 50 }), { status: 504 }); }
  finally { clearTimeout(timer); }
  await assert.rejects(notify(request, address, {
    fetchImpl: async () => Response.json({ id: 'NOT-123', estado: 'inventado' }, { status: 201 }),
  }), { status: 502 });
});

test('Sails protege escrituras, conserva sesión y revoca al cerrar', async (t) => {
  const origin = 'http://127.0.0.1:5173';
  const slowService = createServer((_req, _res) => {}).listen(0, '127.0.0.1');
  await once(slowService, 'listening');
  t.after(() => new Promise((resolve) => {
    slowService.close(resolve);
    slowService.closeAllConnections();
  }));
  const app = await start({
    databasePath: ':memory:', port: 17338, origins: [origin], secureCookie: false,
    notificationUrl: 'http://127.0.0.1:' + slowService.address().port,
  });
  t.after(() => app.close());
  await seed(app.db, demo);
  const base = 'http://127.0.0.1:' + app.sails.hooks.http.server.address().port;
  const get = (url, options) => fetch(base + '/api' + url, options);
  const post = (url, body, headers = {}) => get(url, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  assert.equal((await get('/solicitudes')).status, 401);
  assert.equal((await post('/auth/login', { email: demo.demoEmail, password: demo.demoPassword }, { Origin: 'http://otro.test' })).status, 403);
  assert.equal((await post('/auth/login', { email: demo.demoEmail, password: 'invalid' })).status, 401);
  const login = await post('/auth/login', { email: demo.demoEmail, password: demo.demoPassword });
  assert.equal(login.status, 200);
  const cookieHeader = login.headers.get('set-cookie');
  assert.match(cookieHeader, /HttpOnly/);
  assert.match(cookieHeader, /SameSite=Lax/);
  const Cookie = cookieHeader.split(';')[0];
  const { csrfToken } = await login.json();
  assert.equal((await get('/auth/session', { headers: { Cookie } })).status, 200);
  assert.equal((await post('/solicitudes', sample, { Cookie })).status, 403);
  const headers = { Cookie, 'X-CSRF-Token': csrfToken };
  const created = await post('/solicitudes', sample, headers);
  assert.equal(created.status, 201);
  const record = await created.json();
  assert.equal(record.creador, demo.demoEmail);
  assert.equal(record.analisis.origen, 'simulado');
  const started = performance.now();
  const timedOut = await post('/solicitudes/' + record.id + '/notificaciones', {}, headers);
  const elapsed = performance.now() - started;
  assert.equal(timedOut.status, 504);
  assert.ok(elapsed >= 4800 && elapsed < 5700, 'Límite de cinco segundos con tolerancia del entorno: ' + elapsed);
  assert.equal((await get('/solicitudes/' + record.id, { headers: { Cookie } })).status, 200);
  assert.equal((await post('/auth/logout', {}, headers)).status, 204);
  assert.equal((await get('/auth/session', { headers: { Cookie } })).status, 401);
});
