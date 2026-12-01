-- O plano de um checkout sem resposta do Asaas fica preso à tentativa (Lucas, 29/11/2026): só vira o
-- plano pedido quando a assinatura nova existe. O plano nunca é deduzido do valor pago (desconto e
-- cupom fariam o Completo de R$ 39 virar o Solo).
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS pedido_incerto JSONB;
