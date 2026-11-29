-- Perfil por profissão (29/11/2026, perfis.ts): fica na conta, não no assistente, porque é da
-- pessoa (escolhido no onboarding antes de o WhatsApp existir) e segue igual se ela trocar de
-- número. 'geral' não muda nada nos prompts. perfil_em: quando ela escolheu (o passo do
-- onboarding se marca por ele; o padrão 'geral' não conta como escolha).
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS perfil TEXT NOT NULL DEFAULT 'geral';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS perfil_em TIMESTAMPTZ;
