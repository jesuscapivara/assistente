-- Oitava auditoria (30/11/2026): o valor pago pelo período em curso (com o desconto do cupom) é o
-- crédito de uma troca de plano; o valor cheio não pode virar crédito. E o ditado conta o tamanho do
-- áudio por dia (a OpenAI cobra por minuto), não só a quantidade de pedidos.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS pago_no_periodo_centavos INTEGER;
ALTER TABLE ditados ADD COLUMN IF NOT EXISTS bytes INTEGER NOT NULL DEFAULT 0;
