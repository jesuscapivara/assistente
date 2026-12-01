-- Sétima auditoria (29/11/2026): o ditado do site usa a OpenAI; o teto diário por conta e por IP
-- fica no banco (sobrevive ao deploy e vale para todas as contas de um mesmo script).
CREATE TABLE IF NOT EXISTS ditados (
  chave TEXT NOT NULL,
  em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ditados_chave_em ON ditados (chave, em);
