-- Várias contas por provedor (Lucas, 29/11/2026: "várias contas do Google, várias contas da
-- Microsoft"). Antes era uma linha por provedor; agora uma por conta, e uma delas é a padrão
-- (onde o Teo cria evento e guarda arquivo). A agenda e o e-mail juntam todas.
ALTER TABLE conexoes ADD COLUMN IF NOT EXISTS padrao BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE conexoes SET conta = '' WHERE conta IS NULL;
-- As telas mandam a conta em minúsculas para desligar e trocar a padrão.
UPDATE conexoes SET conta = lower(conta);
ALTER TABLE conexoes ALTER COLUMN conta SET DEFAULT '';
ALTER TABLE conexoes ALTER COLUMN conta SET NOT NULL;
-- A conta que já existia vira a padrão.
UPDATE conexoes SET padrao = TRUE WHERE NOT EXISTS (
  SELECT 1 FROM conexoes c2 WHERE c2.assistente_id = conexoes.assistente_id AND c2.provedor = conexoes.provedor AND c2.padrao
);
ALTER TABLE conexoes DROP CONSTRAINT IF EXISTS conexoes_pkey;
ALTER TABLE conexoes ADD PRIMARY KEY (assistente_id, provedor, conta);
CREATE UNIQUE INDEX IF NOT EXISTS conexoes_uma_padrao ON conexoes (assistente_id, provedor) WHERE padrao;
