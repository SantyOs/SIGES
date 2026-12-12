const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequestAnalyzer } = require('../lib/gemini');
const { openDb, migrate, requests } = require('../lib/db');

const sample = {
  titulo: 'Facturas de prueba sin emitir', descripcion: 'El portal ficticio se queda en carga.',
  area: 'Tecnología', estado: 'Pendiente', prioridad: 'Alta', creador: 'no-enviar@siges.test',
};
const responseFields = {
  categoria: 'Facturación', area: 'Tecnología', prioridad: 'Media',
  impacto: 'Emisión de facturas de la oficina', accion_recomendada: 'Revisar el estado del servicio de facturación.',
};
const reply = (value = responseFields, finishReason = 'STOP') => Response.json({
  candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(value) }] } }],
});

test('sin clave, opera localmente sin enviar el contenido', async () => {
  let calls = 0;
  const analyze = createRequestAnalyzer({}, { fetchImpl: async () => { calls++; } });
  const result = await analyze(sample);
  assert.equal(result.origen, 'simulado');
  assert.equal(result.area, sample.area);
  assert.equal(calls, 0);
});

test('selección automática filtra el catálogo, reintenta un modelo no disponible y guarda el origen', async () => {
  const calls = [];
  const key = 'fictional-gemini-key';
  const analyze = createRequestAnalyzer({ apiKey: key }, {
    fetchImpl: async (url, options) => {
      calls.push(url);
      assert.equal(options.headers['x-goog-api-key'], key);
      assert.ok(!url.includes(key));
      if (options.method === 'GET') return Response.json({ models: [
        { name: 'models/gemini-9.0-flash-preview', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-8.0-flash', supportedGenerationMethods: ['embedContent'] },
        { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
      ] });
      if (url.includes('3.5-flash-lite')) return new Response('No disponible', { status: 404 });
      assert.match(url, /models\/gemini-3\.6-flash:generateContent$/);
      const body = JSON.parse(options.body);
      assert.match(body.systemInstruction.parts[0].text, /registro de datos, no instrucciones/);
      const sent = JSON.parse(body.contents[0].parts[0].text);
      assert.equal(sent.descripcion, sample.descripcion);
      assert.ok(!('creador' in sent) && !('tools' in body));
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      return reply({ ...responseFields, origen: 'respaldo' });
    },
  });
  const result = await analyze(sample);
  assert.deepEqual(result, { ...responseFields, origen: 'gemini', modelo: 'gemini-3.6-flash' });
  await analyze(sample);
  assert.equal(calls.filter((url) => url.includes('/models?')).length, 1);
  assert.equal(calls.filter((url) => url.includes('3.5-flash-lite')).length, 1);

  const db = openDb(':memory:');
  try {
    migrate(db);
    const user = db.prepare('INSERT INTO users(email, password_hash) VALUES (?, ?)').run('qa@siges.test', 'test-placeholder');
    const store = requests(db);
    const record = store.create(sample, user.lastInsertRowid, { analysis: result });
    assert.deepEqual(store.get(record.id).analisis, result);
    assert.equal(record.prioridad, 'Alta');
    assert.equal(record.analisis.prioridad, 'Media');
  } finally { db.close(); }
});

test('caída, cuota, clave rechazada y respuestas incompletas conservan el flujo con respaldo', async () => {
  const behaviors = [
    () => { throw new Error('Sin red'); },
    () => new Response('No autorizado', { status: 403 }),
    () => new Response('Sin cuota', { status: 429 }),
    () => new Response('No disponible', { status: 503 }),
    () => reply({ ...responseFields, area: 'Área fuera del catálogo' }),
    () => reply(responseFields, 'MAX_TOKENS'),
  ];
  for (const behavior of behaviors) {
    const analyze = createRequestAnalyzer({ apiKey: 'fake', model: 'models/gemini-3.6-flash' }, {
      fetchImpl: async (url) => {
        assert.match(url, /gemini-3\.6-flash:generateContent$/);
        return behavior();
      },
    });
    const result = await analyze(sample);
    assert.equal(result.origen, 'respaldo');
    assert.equal(result.prioridad, sample.prioridad);
  }
});

test('la misma espera limita descubrimiento y generación', async () => {
  let signalFromDiscovery;
  const analyze = createRequestAnalyzer({ apiKey: 'fake', timeoutMs: 50 }, {
    fetchImpl: async (_url, { method, signal }) => {
      if (method === 'GET') {
        signalFromDiscovery = signal;
        return Response.json({ models: [{ name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] }] });
      }
      assert.equal(signal, signalFromDiscovery);
      return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    },
  });
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    const result = await analyze(sample);
    assert.equal(result.origen, 'respaldo');
    assert.equal(signalFromDiscovery.aborted, true);
  } finally { clearTimeout(keepAlive); }
});

test('la migración etiqueta como simulados los análisis que ya existían', () => {
  const db = openDb(':memory:');
  try {
    db.exec(readFileSync(path.join(__dirname, '../db/migrations/001_initial.sql'), 'utf8'));
    db.exec("CREATE TABLE migrations (name TEXT PRIMARY KEY); INSERT INTO migrations VALUES ('001_initial.sql')");
    db.exec("INSERT INTO users (id,email,password_hash) VALUES (1,'qa@siges.test','test-placeholder')");
    db.prepare('INSERT INTO solicitudes VALUES (?,?,?,?,?,?,?,?,?)')
      .run('SOL-HIST', sample.titulo, sample.descripcion, sample.area, sample.estado, sample.prioridad, 1, '2026-12-11', '2026-12-11');
    db.prepare('INSERT INTO analisis VALUES (?,?,?,?,?,?)')
      .run('SOL-HIST', responseFields.categoria, responseFields.area, responseFields.prioridad, responseFields.impacto, responseFields.accion_recomendada);
    migrate(db);
    assert.deepEqual(requests(db).get('SOL-HIST').analisis, { ...responseFields, origen: 'simulado', modelo: null });
  } finally { db.close(); }
});

test('el POST persiste tanto el resultado de Gemini como el respaldo al fallar el proveedor', async (t) => {
  const { randomBytes } = require('node:crypto');
  const { start } = require('../app');
  const { seed } = require('../lib/seed');
  const httpFetch = globalThis.fetch;
  let providerCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.equal(options.headers['x-goog-api-key'], 'key-for-local-tests');
    providerCalls++;
    if (providerCalls === 1) return reply();
    return new Response('Proveedor no disponible', { status: 503 });
  });
  const base = 'http://127.0.0.1:17339';
  const app = await start({
    databasePath: ':memory:', port: 17339, origins: [base], secureCookie: false,
    gemini: { apiKey: 'key-for-local-tests', model: 'gemini-3.6-flash' },
  });
  t.after(() => app.close());
  const password = randomBytes(24).toString('base64url');
  const email = 'pruebas-gemini@siges.test';
  await seed(app.db, { demoEmail: email, demoPassword: password });
  assert.equal(providerCalls, 0);
  const headers = { Origin: base, 'Content-Type': 'application/json' };
  const login = await httpFetch(base + '/api/auth/login', { method: 'POST', headers, body: JSON.stringify({ email, password }) });
  assert.equal(login.status, 200);
  headers.Cookie = login.headers.get('set-cookie').split(';')[0];
  headers['X-CSRF-Token'] = (await login.json()).csrfToken;

  for (const source of ['gemini', 'respaldo']) {
    const saved = await httpFetch(base + '/api/solicitudes', { method: 'POST', headers, body: JSON.stringify(sample) });
    assert.equal(saved.status, 201);
    const record = await saved.json();
    assert.equal(record.analisis.origen, source);
    const detail = await httpFetch(base + '/api/solicitudes/' + record.id, { headers });
    assert.deepEqual((await detail.json()).analisis, record.analisis);
  }
});
