CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  demo_key TEXT UNIQUE
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);

CREATE TABLE solicitudes (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL CHECK (length(trim(titulo)) BETWEEN 1 AND 120),
  descripcion TEXT NOT NULL CHECK (length(trim(descripcion)) BETWEEN 1 AND 4000),
  area TEXT NOT NULL CHECK (area IN ('Tecnología', 'Operaciones', 'Administración')),
  estado TEXT NOT NULL CHECK (estado IN ('Pendiente', 'En curso', 'Resuelta')),
  prioridad TEXT NOT NULL CHECK (prioridad IN ('Baja', 'Media', 'Alta')),
  creador_id INTEGER NOT NULL REFERENCES users(id),
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);
CREATE INDEX solicitudes_orden ON solicitudes(creado_en DESC, id DESC);
CREATE INDEX solicitudes_estado ON solicitudes(estado);
CREATE INDEX solicitudes_area ON solicitudes(area);
CREATE INDEX solicitudes_prioridad ON solicitudes(prioridad);

CREATE TABLE analisis (
  solicitud_id TEXT PRIMARY KEY REFERENCES solicitudes(id) ON DELETE CASCADE,
  categoria TEXT NOT NULL,
  area TEXT NOT NULL CHECK (area IN ('Tecnología', 'Operaciones', 'Administración')),
  prioridad TEXT NOT NULL CHECK (prioridad IN ('Baja', 'Media', 'Alta')),
  impacto TEXT NOT NULL,
  accion_recomendada TEXT NOT NULL
);
