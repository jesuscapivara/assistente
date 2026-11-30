-- Sexta auditoria do dinheiro (29/11/2026).
-- Lembretes da conciliação (estorno esperando autorização, devolução manual): um por dia, por assunto.
CREATE TABLE IF NOT EXISTS alertas_cobranca (
  chave TEXT NOT NULL,
  dia   DATE NOT NULL,
  PRIMARY KEY (chave, dia)
);

-- Recusas de cartão por conta e por IP: no banco (em memória, um deploy zerava o limite).
CREATE TABLE IF NOT EXISTS recusas_cartao (
  chave TEXT NOT NULL,
  em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recusas_cartao_chave ON recusas_cartao (chave, em);

-- Devolução manual feita pela equipe (marcada no admin).
ALTER TABLE estornos ADD COLUMN IF NOT EXISTS devolvido_em TIMESTAMPTZ;
