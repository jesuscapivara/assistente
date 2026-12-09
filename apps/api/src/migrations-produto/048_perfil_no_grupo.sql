-- Multi WhatsApp (F9, pedido do Lucas em 09/12/2026): o número secundário entra no grupo 🤖 Teo do
-- principal e manda comando como ele ("é a mesma pessoa"). `no_grupo_em` marca que já entrou;
-- `lid` é o endereço que o grupo usa para ele (o remetente da mensagem no grupo pode vir só pelo
-- LID), para o principal reconhecer o comando.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS no_grupo_em TIMESTAMPTZ;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS lid TEXT;
