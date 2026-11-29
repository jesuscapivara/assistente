-- Troca de plano ou pacote esperando a diferença ser paga (auditoria do Asaas, 29/11/2026): sem o
-- pagamento confirmado (cartão na hora ou o webhook da fatura), a troca não vale.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS troca_pendente JSONB;
