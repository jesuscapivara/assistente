-- Indique e ganhe (Lucas, 29/11/2026; indicacao.ts): cada conta tem um código; quem entra pelo link
-- ganha 30 dias grátis; quem indicou ganha 1 mês quando o indicado paga pela primeira vez.
CREATE TABLE IF NOT EXISTS indicacao_codigos (
  usuario_id  TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  codigo      TEXT NOT NULL UNIQUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS indicacoes (
  -- Cada pessoa só pode ser indicada uma vez.
  indicado_id     TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  indicador_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Quando o indicado pagou pela primeira vez e o mês de quem indicou foi dado.
  recompensado_em TIMESTAMPTZ,
  CHECK (indicado_id <> indicador_id)
);
CREATE INDEX IF NOT EXISTS indicacoes_indicador ON indicacoes (indicador_id);
