-- Vigia de resposta (pesquisa de mercado, 28/11/2026): "me avisa quando X responder".
-- Nasce sozinho em cada envio (origem 'envio', 48 h, só avisa a resposta) ou a pedido do
-- agente pelo MCP ('agente': avisa a resposta e também quando o prazo vence sem resposta).
-- E-mail: o fio do Gmail e quantas mensagens ele tinha quando o vigia nasceu.
CREATE TABLE IF NOT EXISTS vigias (
  id              SERIAL PRIMARY KEY,
  chat_jid        TEXT REFERENCES contatos(jid) ON DELETE CASCADE,
  email_conversa  TEXT,
  email_mensagens INT,
  email_assunto   TEXT NOT NULL DEFAULT '',
  motivo          TEXT NOT NULL DEFAULT '',
  origem          TEXT NOT NULL CHECK (origem IN ('envio', 'agente', 'email')),
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em       TIMESTAMPTZ NOT NULL,
  respondido_em   TIMESTAMPTZ,
  vencido_avisado BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (chat_jid IS NOT NULL OR email_conversa IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS vigias_abertas ON vigias (chat_jid) WHERE respondido_em IS NULL;

-- Pessoas importantes furam o silêncio (avisa a qualquer mensagem); silenciar tira o
-- contato dos avisos de urgência. Decisão do dono, nunca do modelo.
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS importancia TEXT NOT NULL DEFAULT 'normal'
  CHECK (importancia IN ('importante', 'normal', 'silenciar'));

-- De quantos em quantos dias o dono quer falar com a pessoa ("quem esfriou").
-- NULL = o padrão do radar pela relação (cliente 21, família 14, amigo 30).
ALTER TABLE contatos ADD COLUMN IF NOT EXISTS cadencia_dias SMALLINT CHECK (cadencia_dias BETWEEN 1 AND 365);

-- O que mudou na vida do contato (nome no WhatsApp, "mudei de número", emprego, cidade),
-- percebido por regra na chegada da mensagem.
CREATE TABLE IF NOT EXISTS mudancas (
  id           SERIAL PRIMARY KEY,
  chat_jid     TEXT NOT NULL REFERENCES contatos(jid) ON DELETE CASCADE,
  tipo         TEXT NOT NULL,
  descricao    TEXT NOT NULL,
  mensagem_id  TEXT,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mudancas_data ON mudancas (criado_em DESC);
