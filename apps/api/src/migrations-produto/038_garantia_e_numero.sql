-- Quarta auditoria do dinheiro (29/11/2026).
-- A garantia usada fica guardada pelo CPF/CNPJ e pelo número do WhatsApp, e sobrevive à exclusão da
-- conta: excluir e recriar não dá garantia nova (por 12 meses).
CREATE TABLE IF NOT EXISTS garantias_usadas (
  chave    TEXT PRIMARY KEY,
  usada_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- O número pareado por código é comprovado (o código só funciona no celular daquele número).
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS pareado_por_codigo BOOLEAN NOT NULL DEFAULT false;

-- Número do WhatsApp na forma canônica (DDI + DDD + 8 últimos): com e sem o 9º dígito é o mesmo número.
DELETE FROM numeros_whatsapp a USING numeros_whatsapp b
 WHERE a.numero LIKE '55%' AND b.numero LIKE '55%' AND length(a.numero) IN (12, 13) AND length(b.numero) IN (12, 13)
   AND left(a.numero, 4) || right(a.numero, 8) = left(b.numero, 4) || right(b.numero, 8)
   AND (a.primeiro_em, a.numero) > (b.primeiro_em, b.numero);
UPDATE numeros_whatsapp SET numero = left(numero, 4) || right(numero, 8) WHERE numero LIKE '55%' AND length(numero) = 13;
