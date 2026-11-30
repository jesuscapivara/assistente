-- Chave própria da API Anthropic (29/11/2026, chave_propria.ts). Uma por conta, cifrada com o
-- cofre (AES-256-GCM, chave derivada do BETTER_AUTH_SECRET). `final` são os 4 últimos caracteres,
-- o único pedaço que a tela mostra. Tabela própria, e não coluna em "user", para a chave nunca
-- vir junto da sessão do login.
CREATE TABLE IF NOT EXISTS chaves_ia (
  usuario_id  TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  chave       TEXT NOT NULL,
  final       TEXT NOT NULL,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
