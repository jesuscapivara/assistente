-- O texto dos avisos do Teo no WhatsApp (chat consigo mesmo e grupo 🤖 Teo), pelo id da mensagem.
-- Reagir com ✅ ou 👍 num lembrete marca a tarefa como feita (pedido do Douglas, 01/12/2026): a
-- reação só traz o id da mensagem, e é por aqui que se sabe qual tarefa ela era. Fica 14 dias.
CREATE TABLE IF NOT EXISTS avisos_vistos (
  id TEXT PRIMARY KEY,
  texto TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS avisos_vistos_criado_em ON avisos_vistos (criado_em);
