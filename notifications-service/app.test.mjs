import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from './app.mjs';

const valid = { solicitud_id: 'SOL-001', titulo: 'Notificación de prueba', prioridad: 'Alta' };
const post = (body, type = 'application/json') => app.request('/notificaciones', {
  method: 'POST', headers: { 'Content-Type': type }, body,
});

test('acepta las prioridades del enunciado y devuelve un ID distinto por envío', async () => {
  const ids = new Set();
  for (const prioridad of ['Baja', 'Media', 'Alta']) {
    const response = await post(JSON.stringify({ ...valid, prioridad }));
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = await response.json();
    assert.equal(result.estado, 'recibida');
    assert.match(result.id, /^NOT-[a-f0-9-]+$/);
    assert.ok(!ids.has(result.id));
    ids.add(result.id);
  }
});

test('responde 400 con el error común a tipos, tamaños, JSON y campos inválidos', async () => {
  const cases = [
    [JSON.stringify(valid), 'text/plain'],
    ['{'],
    ['null'],
    [JSON.stringify({ ...valid, solicitud_id: ' ' })],
    [JSON.stringify({ ...valid, titulo: null })],
    [JSON.stringify({ ...valid, prioridad: 'Urgente' })],
    [JSON.stringify({ ...valid, titulo: 'x'.repeat(9000) })],
  ];
  for (const args of cases) {
    const response = await post(...args);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'datos_invalidos' });
  }
});
