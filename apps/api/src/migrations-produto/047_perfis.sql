-- Multi WhatsApp (Duo, docs/planos/PLANO-MULTI-WHATSAPP.md, F1): uma conta passa a ter vários
-- assistentes, um por número, chamados perfis ("Pessoal", "Empresa"). Cada um segue com processo,
-- schema e instância próprios: o envio de um nunca sai pelo número do outro.
--
-- O que é da conta (grupo 🤖 Teo, frota, Telegram, avisos) fica no perfil principal, que é o que
-- todo assistente de hoje vira aqui: ninguém tem dado movido de lugar.

-- Só para frente: depois desta, a versão anterior do produto não cadastra ninguém novo (ela fazia
-- ON CONFLICT (user_id)). Voltar o deploy exige a versão com esta migração.
ALTER TABLE assistentes DROP CONSTRAINT IF EXISTS assistentes_user_id_key;

-- O schema public fechado para os assistentes de uma vez (antes, a cada cadastro).
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE INDEX IF NOT EXISTS assistentes_user_id ON assistentes (user_id);

ALTER TABLE assistentes
  ADD COLUMN IF NOT EXISTS perfil_nome TEXT NOT NULL DEFAULT 'Pessoal',
  ADD COLUMN IF NOT EXISTS perfil_letra TEXT NOT NULL DEFAULT 'P',
  ADD COLUMN IF NOT EXISTS perfil_cor TEXT NOT NULL DEFAULT 'perfil-1',
  ADD COLUMN IF NOT EXISTS principal BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ordem INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE assistentes ADD CONSTRAINT assistentes_perfil_letra CHECK (perfil_letra ~ '^[A-Z]$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE assistentes ADD CONSTRAINT assistentes_perfil_nome CHECK (length(btrim(perfil_nome)) BETWEEN 1 AND 30);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Na mesma conta: nome e letra sem repetir, e um principal só.
CREATE UNIQUE INDEX IF NOT EXISTS assistentes_conta_nome ON assistentes (user_id, lower(btrim(perfil_nome)));
CREATE UNIQUE INDEX IF NOT EXISTS assistentes_conta_letra ON assistentes (user_id, perfil_letra);
CREATE UNIQUE INDEX IF NOT EXISTS assistentes_conta_principal ON assistentes (user_id) WHERE principal;

-- A porta vem de uma sequência: o MAX(porta) + 1 de antes colidia com duas criações ao mesmo tempo.
CREATE SEQUENCE IF NOT EXISTS assistentes_porta_seq;
SELECT setval('assistentes_porta_seq', GREATEST((SELECT COALESCE(MAX(porta), 3100) FROM assistentes), 3100));

-- Números a mais comprados (o "número extra", cobrança na F7). O plano dá a base (planos.ts, numeros).
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS numeros_extras INTEGER NOT NULL DEFAULT 0;
DO $$ BEGIN
  ALTER TABLE assinaturas ADD CONSTRAINT assinaturas_numeros_extras CHECK (numeros_extras BETWEEN 0 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
