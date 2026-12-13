-- Onboarding (auditoria de 13/12/2026, depois do cadastro do João Júnior).
-- `grupo_boas_vindas_em`: marcada antes de mandar as boas-vindas, para uma rodada que cai entre o
-- envio e o `grupo_pronto_em` não mandar de novo (como o `grupo_oi_em` já fazia com o oi).
-- `lembrete_agente_n`/`_em`: quantos lembretes de "ligue o seu agente de IA" já saíram (2 h, 24 h, 72 h).
-- `lembrete_cadastro_n`/`_em`, em assinaturas: e-mails a quem criou a conta e não conectou o WhatsApp.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_boas_vindas_em TIMESTAMPTZ;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS lembrete_agente_n INT NOT NULL DEFAULT 0;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS lembrete_agente_em TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS lembrete_cadastro_n INT NOT NULL DEFAULT 0;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS lembrete_cadastro_em TIMESTAMPTZ;
-- Quem já passou do onboarding não recebe lembrete retroativo.
UPDATE assistentes SET grupo_boas_vindas_em = grupo_pronto_em WHERE grupo_pronto_em IS NOT NULL AND grupo_boas_vindas_em IS NULL;
UPDATE assistentes SET lembrete_agente_n = 3 WHERE criado_em < now() - interval '1 day';
UPDATE assinaturas s SET lembrete_cadastro_n = 2 FROM "user" u WHERE u.id = s.usuario_id AND u."createdAt" < now() - interval '1 day';
