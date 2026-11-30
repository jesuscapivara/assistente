-- Cada pagamento que o Teo já aplicou (mensalidade ou diferença de troca). No cartão, o Asaas manda
-- PAYMENT_CONFIRMED na aprovação e PAYMENT_RECEIVED ~32 dias depois: o segundo aviso do mesmo
-- pagamento não pode ser tratado como "pagamento sem destino" (o Teo estornava). Sem chave
-- estrangeira: sobrevive à exclusão da conta.
CREATE TABLE IF NOT EXISTS pagamentos_aplicados (
  pagamento_id  TEXT PRIMARY KEY,
  usuario_id    TEXT NOT NULL,
  assinatura_id TEXT,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
