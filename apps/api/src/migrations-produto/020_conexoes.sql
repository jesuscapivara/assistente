-- Conexões de cada assistente com outros serviços (Google, Microsoft e os próximos).
-- Uma linha por provedor; o refresh token cifrado (cofre.ts). Substitui as colunas
-- google_* de assistentes (018), que nunca chegaram a ser usadas.
CREATE TABLE IF NOT EXISTS conexoes (
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  provedor TEXT NOT NULL CHECK (provedor IN ('google', 'microsoft')),
  refresh TEXT NOT NULL,
  conta TEXT,
  escopos TEXT[] NOT NULL DEFAULT '{}',
  conectado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (assistente_id, provedor)
);
