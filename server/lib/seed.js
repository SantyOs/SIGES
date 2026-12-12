const bcrypt = require('bcrypt');
const { requests } = require('./db');
const { credentials } = require('./domain');

const samples = [
  ['SOL-DEMO-005', 'Error al generar facturas', 'El portal no completa la emisión de facturas de prueba.', 'Tecnología', 'Pendiente', 'Alta'],
  ['SOL-DEMO-004', 'Actualizar inventario de suministros', 'Revisar las existencias de la oficina principal.', 'Operaciones', 'En curso', 'Media'],
  ['SOL-DEMO-003', 'Renovar acceso al portal interno', 'Actualizar el acceso de la cuenta ficticia de operaciones.', 'Tecnología', 'Resuelta', 'Baja'],
  ['SOL-DEMO-002', 'Revisar comprobantes de viáticos', 'Organizar los comprobantes ficticios del último periodo.', 'Administración', 'Pendiente', 'Media'],
  ['SOL-DEMO-001', 'Coordinar entrega de equipos', 'Confirmar la recepción del lote de equipos de prueba.', 'Operaciones', 'Pendiente', 'Alta'],
];

async function seed(db, config) {
  const { email, password } = credentials({ email: config.demoEmail, password: config.demoPassword });
  const passwordHash = await bcrypt.hash(password, 12);
  const upsert = db.prepare(`INSERT INTO users(email, password_hash, demo_key) VALUES (?, ?, 'demo')
    ON CONFLICT(demo_key) DO UPDATE SET email = excluded.email, password_hash = excluded.password_hash
    RETURNING id`);
  const data = requests(db);
  db.transaction(() => {
    const user = upsert.get(email, passwordHash);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    for (const [id, titulo, descripcion, area, estado, prioridad] of samples) {
      if (!data.get(id)) data.create({ titulo, descripcion, area, estado, prioridad }, user.id, { id });
    }
  })();
}

module.exports = { seed };
