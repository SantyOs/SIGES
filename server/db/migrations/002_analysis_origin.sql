ALTER TABLE analisis ADD COLUMN origen TEXT NOT NULL DEFAULT 'simulado'
  CHECK (origen IN ('simulado', 'gemini', 'respaldo'));
ALTER TABLE analisis ADD COLUMN modelo TEXT;
