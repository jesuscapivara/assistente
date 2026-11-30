-- Planos Solo, Duo e Completo, mensal ou anual (Lucas, 29/11/2026; planos.ts). Quem já
-- assinava fica no Solo mensal, que era o único plano.
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS plano TEXT NOT NULL DEFAULT 'solo' CHECK (plano IN ('solo', 'duo', 'completo'));
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS ciclo TEXT NOT NULL DEFAULT 'mensal' CHECK (ciclo IN ('mensal', 'anual'));
