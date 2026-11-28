-- E-mails da pessoa, vindos do Google Contatos: é por eles que a pessoa importante também
-- avisa quando escreve por e-mail (pesquisa de mercado, item 7).
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS emails TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS contatos_emails ON contatos USING GIN (emails);

-- O que o agente fez pelo MCP (item 9): cada ferramenta que muda algo ou envia, com um
-- resumo dos argumentos. O dono vê em Conexões; some depois de 90 dias.
CREATE TABLE IF NOT EXISTS acoes_agente (
  id          BIGSERIAL PRIMARY KEY,
  ferramenta  TEXT NOT NULL,
  resumo      TEXT NOT NULL DEFAULT '',
  permissao   TEXT NOT NULL DEFAULT '',
  ok          BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS acoes_agente_data ON acoes_agente (criado_em DESC);
