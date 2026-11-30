-- Segunda auditoria do dinheiro (29/11/2026).
-- Estornos da garantia: cada cobrança a devolver fica registrada ANTES de apagar a assinatura, e o
-- laço do produto tenta de novo o que não saiu. "manual" é o que a equipe devolve por Pix (boleto,
-- estorno recusado). Nada some se o processo cair no meio.
CREATE TABLE IF NOT EXISTS estornos (
  pagamento_id  TEXT PRIMARY KEY,
  usuario_id    TEXT NOT NULL,
  email         TEXT,
  valor         NUMERIC(10, 2) NOT NULL,
  forma         TEXT,
  situacao      TEXT NOT NULL DEFAULT 'a_estornar' CHECK (situacao IN ('a_estornar', 'estornado', 'manual', 'devolvido')),
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estornos_pendentes ON estornos (situacao) WHERE situacao IN ('a_estornar', 'manual');

-- A última troca paga: se a diferença for estornada ou contestada, a troca é desfeita.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS ultima_troca JSONB;

-- O pacote não fica "guardado" no Completo: a tela mostraria um valor e o Asaas cobraria outro.
UPDATE assinaturas SET pacote_ia = false WHERE plano = 'completo' AND pacote_ia;
