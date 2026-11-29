-- Regras de conta do Lucas (29/11/2026, auditoria):
-- 1. Todo número de WhatsApp que já passou pelo Teo fica guardado, mesmo que a conta seja excluída:
--    um número ligado a outra conta não conecta, e os dias grátis da indicação valem uma vez por número.
CREATE TABLE IF NOT EXISTS numeros_whatsapp (
  numero      TEXT PRIMARY KEY,
  -- Sem chave estrangeira de propósito: a linha sobrevive à exclusão da conta.
  usuario_id  TEXT NOT NULL,
  primeiro_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Este número já usou os dias grátis de uma indicação.
  indicacao_usada BOOLEAN NOT NULL DEFAULT false
);

-- 2. O plano escolhido no checkout só vale depois do pagamento: até lá fica como pedido.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS plano_pedido TEXT;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS ciclo_pedido TEXT;

-- Os números que já estão no Teo entram no registro (o mais antigo fica como dono).
INSERT INTO numeros_whatsapp (numero, usuario_id, indicacao_usada)
SELECT DISTINCT ON (s.numero) s.numero, s.user_id, EXISTS (SELECT 1 FROM indicacoes i WHERE i.indicado_id = s.user_id)
  FROM assistentes s WHERE s.numero IS NOT NULL
 ORDER BY s.numero, s.criado_em
ON CONFLICT (numero) DO NOTHING;
