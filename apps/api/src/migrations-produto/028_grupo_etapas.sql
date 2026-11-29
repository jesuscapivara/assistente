-- Etapas do grupo "🤖 Teo" (29/11/2026, primeiro chip real): logo depois de criar o grupo, o
-- WhatsApp ainda não sabe que a pessoa e o Teo estão nele ("you're not participating in that
-- group") e a mensagem falha. Cada etapa fica marcada para a próxima rodada concluir o que faltou
-- sem repetir o que já saiu.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_oi_em TIMESTAMPTZ;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_pronto_em TIMESTAMPTZ;
