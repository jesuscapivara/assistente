-- Terceira auditoria do dinheiro (29/11/2026).
-- Garantia por assinatura: começa no primeiro pagamento de cada assinatura nova (quem volta depois de
-- 30 dias da anterior ganha os 7 dias de novo), e vale uma vez (garantia_usada_em).
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS garantia_desde TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS garantia_assinatura TEXT;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS garantia_usada_em TIMESTAMPTZ;
UPDATE assinaturas SET garantia_desde = primeiro_pagamento_em, garantia_assinatura = assinatura_id
 WHERE garantia_desde IS NULL AND primeiro_pagamento_em IS NOT NULL;

-- A assinatura encerrada por atraso: se o pagamento dela cair depois (boleto compensando), o período vale.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS encerrada_por_atraso TEXT;

-- O plano pedido vale a partir desta data (pago adiantado: quem cancelou e voltou com dias sobrando).
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS plano_pedido_desde DATE;
