-- Variáveis próprias de um assistente (Telegram, KoreOS, ajustes), cifradas em JSON.
-- Não sobrescrevem o que isola o assistente (banco, portas, tokens): ver assistentes.ts.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS env_extra TEXT;
