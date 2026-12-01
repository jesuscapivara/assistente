-- Registro do Teo (registro.ts, 01/12/2026): avisos e erros (level >= 40 do pino) do produto e de
-- cada assistente, saneados (sem token, telefone, e-mail nem texto de conversa), por 30 dias. O log do
-- container sumia a cada deploy; aqui fica consultável pela rota do admin e entra no backup diário.
CREATE TABLE IF NOT EXISTS log_eventos (
  id          BIGSERIAL PRIMARY KEY,
  em          TIMESTAMPTZ NOT NULL,
  nivel       SMALLINT NOT NULL,
  assistente  TEXT,
  msg         TEXT NOT NULL,
  dados       JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS log_eventos_em ON log_eventos (em);
CREATE INDEX IF NOT EXISTS log_eventos_assistente ON log_eventos (assistente, em) WHERE assistente IS NOT NULL;

-- Último alerta de cada assunto (regra + assistente): a espera vale entre deploys.
CREATE TABLE IF NOT EXISTS alertas_enviados (
  chave       TEXT PRIMARY KEY,
  enviado_em  TIMESTAMPTZ NOT NULL,
  vezes       INT NOT NULL DEFAULT 1
);
