-- Canal do WhatsApp (newsletter) em que o dono publica (pedido do Lucas, 17/11/2026: o
-- "Time KoreOS Novidades"). Fica em `contatos` só para a busca e o envio acharem: nenhuma
-- mensagem dele é gravada (o webhook continua tratando @newsletter como ruído), não tem
-- ficha, espera nem pendência, e nunca sai pela autonomia, só pelo ok do dono.
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS canal BOOLEAN NOT NULL DEFAULT FALSE;
