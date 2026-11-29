-- Pacote "Teo responde no WhatsApp" (Lucas, 29/11/2026): adicional do Solo e do Duo, cobrado na
-- mesma assinatura do Asaas (planos.ts). No Completo já está incluído.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS pacote_ia BOOLEAN NOT NULL DEFAULT FALSE;
