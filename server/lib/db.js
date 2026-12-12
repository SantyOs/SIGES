const Database = require('better-sqlite3');
const { mkdirSync, readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { simulateAnalysis, validateAnalysis } = require('./domain');

function openDb(filename) {
  if (filename !== ':memory:') mkdirSync(path.dirname(filename), { recursive: true });
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

function migrate(db) {
  const directory = path.join(__dirname, '../db/migrations');
  db.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
  const applied = db.prepare('SELECT name FROM migrations WHERE name = ?');
  const mark = db.prepare('INSERT INTO migrations(name) VALUES (?)');
  for (const name of readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()) {
    db.transaction(() => {
      if (applied.get(name)) return;
      db.exec(readFileSync(path.join(directory, name), 'utf8'));
      mark.run(name);
    }).immediate();
  }
}

const projection = `SELECT s.id, s.titulo, s.descripcion, s.area, s.estado, s.prioridad,
  s.creado_en, s.actualizado_en, u.email AS creador
  FROM solicitudes s JOIN users u ON u.id = s.creador_id`;

function requests(db, analyze = simulateAnalysis) {
  const detail = db.prepare(projection + ' WHERE s.id = ?');
  const readAnalysis = db.prepare(`SELECT categoria, area, prioridad, impacto, accion_recomendada, origen, modelo
    FROM analisis WHERE solicitud_id = ?`);
  const insert = db.prepare(`INSERT INTO solicitudes
    (id, titulo, descripcion, area, estado, prioridad, creador_id, creado_en, actualizado_en)
    VALUES (@id, @titulo, @descripcion, @area, @estado, @prioridad, @creador_id, @now, @now)`);
  const insertAnalysis = db.prepare(`INSERT INTO analisis
    (solicitud_id, categoria, area, prioridad, impacto, accion_recomendada, origen, modelo)
    VALUES (@id, @categoria, @area, @prioridad, @impacto, @accion_recomendada, @origen, @modelo)`);
  const update = db.prepare(`UPDATE solicitudes SET titulo = @titulo, descripcion = @descripcion,
    area = @area, estado = @estado, prioridad = @prioridad, actualizado_en = @now WHERE id = @id`);
  const remove = db.prepare('DELETE FROM solicitudes WHERE id = ?');
  const counts = db.prepare(`SELECT count(*) AS total,
    coalesce(sum(estado = 'Pendiente'), 0) AS pendientes FROM solicitudes`);

  function get(id) {
    const result = detail.get(id);
    return result ? { ...result, analisis: readAnalysis.get(id) || null } : null;
  }

  return {
    get,
    list(filters) {
      const keys = ['estado', 'prioridad', 'area'].filter((key) => Object.hasOwn(filters, key));
      const where = keys.length ? ' WHERE ' + keys.map((key) => 's.' + key + ' = ?').join(' AND ') : '';
      const solicitudes = db.prepare(projection + where + ' ORDER BY s.creado_en DESC, s.id DESC')
        .all(...keys.map((key) => filters[key]));
      return { solicitudes, indicadores: counts.get() };
    },
    create: db.transaction((value, userId, { id = 'SOL-' + randomUUID(), analysis } = {}) => {
      const now = new Date().toISOString();
      insert.run({ ...value, id, creador_id: userId, now });
      const result = validateAnalysis(analysis ?? analyze(value));
      insertAnalysis.run({ ...result, id, origen: result.origen ?? 'simulado', modelo: result.modelo ?? null });
      return get(id);
    }),
    update: db.transaction((id, changes) => {
      const record = detail.get(id);
      if (!record) return null;
      update.run({ ...record, ...changes, id, now: new Date().toISOString() });
      return get(id);
    }),
    remove(id) { return Boolean(remove.run(id).changes); },
  };
}

module.exports = { openDb, migrate, requests };
