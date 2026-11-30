-- Inscrições na OAB do dono (perfil advogado; publicacoes.ts), na conta como o perfil: são da pessoa
-- e seguem iguais se ela trocar de número. Chegam ao processo dela como TEO_OABS ("PE:33226,CE:1234").
-- Vazio: o acompanhamento do DJEN fica desligado.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS oabs TEXT[] NOT NULL DEFAULT '{}';
