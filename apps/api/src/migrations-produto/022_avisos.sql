-- Central de avisos (28/11/2026): o WhatsApp não notifica mensagem da própria conta, então
-- o aviso no chat consigo mesmo chega mudo. O produto entrega por canais que tocam:
-- Telegram do Teo, notificação do site (PWA) e o WhatsApp do KoreOS, nessa ordem.

-- Telegram: o chat da pessoa com o bot do Teo, ligado pelo /start com código.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT UNIQUE;
-- WhatsApp do KoreOS: o número da pessoa que mandou "ativar CÓDIGO" para o número de avisos.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS aviso_whatsapp TEXT;

-- Códigos de uso único para ligar um canal (vale 15 min).
CREATE TABLE IF NOT EXISTS avisos_codigos (
  codigo        TEXT PRIMARY KEY,
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  canal         TEXT NOT NULL CHECK (canal IN ('telegram', 'whatsapp')),
  expira_em     TIMESTAMPTZ NOT NULL
);

-- Notificação do site: uma inscrição por aparelho (navegador) da pessoa.
CREATE TABLE IF NOT EXISTS push_inscricoes (
  id            BIGSERIAL PRIMARY KEY,
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  endpoint      TEXT NOT NULL UNIQUE,
  p256dh        TEXT NOT NULL,
  auth          TEXT NOT NULL,
  aparelho      TEXT NOT NULL DEFAULT '',
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- O que a plataforma guarda para si (instância do WhatsApp de avisos), cifrado.
CREATE TABLE IF NOT EXISTS produto_config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

-- Avisos entregues pelo WhatsApp do KoreOS: o teto por pessoa e total protege esse número.
CREATE TABLE IF NOT EXISTS avisos_whatsapp_enviados (
  id            BIGSERIAL PRIMARY KEY,
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  enviado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS avisos_whatsapp_enviados_data ON avisos_whatsapp_enviados (enviado_em);
