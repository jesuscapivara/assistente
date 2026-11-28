-- Cobrança do KoreOS Teo (28/11/2026): mensal fixo pelo Asaas do KoreOS, sem teste grátis e com
-- garantia de reembolso de 7 dias (como o KoreOS, que dá 30). Quem já estava no beta fica isento.
-- O acesso vale enquanto: isento, ou pago_ate no futuro (o webhook estende a cada pagamento).
CREATE TABLE IF NOT EXISTS assinaturas (
  usuario_id     TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  isento         BOOLEAN NOT NULL DEFAULT FALSE,
  teste_ate      TIMESTAMPTZ,
  cliente_id     TEXT,
  assinatura_id  TEXT UNIQUE,
  status         TEXT NOT NULL DEFAULT 'aguardando' CHECK (status IN ('teste', 'aguardando', 'ativa', 'atrasada', 'cancelada')),
  pago_ate       TIMESTAMPTZ,
  -- Começo da garantia: o primeiro pagamento confirmado.
  primeiro_pagamento_em TIMESTAMPTZ,
  fatura_url     TEXT,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Quem já tinha conta no beta não paga.
INSERT INTO assinaturas (usuario_id, isento, status)
SELECT id, TRUE, 'ativa' FROM "user" ON CONFLICT (usuario_id) DO NOTHING;

-- Eventos do webhook já tratados (o Asaas reenvia).
CREATE TABLE IF NOT EXISTS asaas_eventos (
  id           TEXT PRIMARY KEY,
  recebido_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
