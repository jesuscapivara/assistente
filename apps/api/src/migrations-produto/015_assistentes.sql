-- KoreOS Teo (F2): um assistente por pessoa. Cada um roda num processo próprio, com um
-- schema e um usuário do Postgres próprios (a_<id>), que só enxergam o que é dele.
-- Esta tabela é do produto e fica no schema public, que os assistentes não alcançam.
CREATE TABLE IF NOT EXISTS assistentes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES "user" ("id") ON DELETE CASCADE,
  nome TEXT NOT NULL,
  numero TEXT,
  -- schema e usuário do Postgres (o mesmo nome, a_<id>)
  esquema TEXT NOT NULL UNIQUE,
  -- segredos cifrados (AES-256-GCM, chave derivada do BETTER_AUTH_SECRET)
  senha_db TEXT NOT NULL,
  token_instancia TEXT NOT NULL,
  webhook_token TEXT NOT NULL,
  instancia TEXT NOT NULL UNIQUE,
  porta INTEGER NOT NULL UNIQUE,
  -- novo: só o registro; pareando: código pedido; conectado: WhatsApp ligado; parado: desligado
  estado TEXT NOT NULL DEFAULT 'novo' CHECK (estado IN ('novo', 'pareando', 'conectado', 'parado')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
