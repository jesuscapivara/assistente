-- Moderador dos grupos (pedido do Lucas, 10/12/2026; docs/planos/PLANO-MODERADOR-GRUPOS.md).
-- Fase 1 é só observação: o Teo marca a mensagem suspeita e avisa o dono, sem apagar nem remover.
-- A avaliação do dono ("spam N" / "não era N") é o que decide se a fase 2 pode agir sozinha.
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS moderado BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS moderacao_ocorrencias (
  id           SERIAL PRIMARY KEY,
  grupo_jid    TEXT NOT NULL REFERENCES contatos(jid) ON DELETE CASCADE,
  mensagem_id  TEXT NOT NULL UNIQUE,
  autor_jid    TEXT,
  autor_nome   TEXT,
  trecho       TEXT NOT NULL DEFAULT '',
  motivos      TEXT[] NOT NULL DEFAULT '{}',
  avaliacao    TEXT CHECK (avaliacao IN ('spam', 'nao_era')),
  avaliada_em  TIMESTAMPTZ,
  criada_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderacao_ocorrencias_grupo ON moderacao_ocorrencias (grupo_jid, criada_em DESC);
