-- OAuth do MCP do KoreOS Teo (o "Conectar" do claude.ai e do Claude Code), portado do
-- KoreOS (services/mcp/mcpOAuthService.js). O token fica preso ao assistente da pessoa.
CREATE TABLE IF NOT EXISTS mcp_clientes (
  client_id TEXT PRIMARY KEY,
  segredo_hash TEXT NOT NULL DEFAULT '',
  metodo_auth TEXT NOT NULL DEFAULT 'none',
  nome TEXT NOT NULL,
  redirect_uris TEXT[] NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mcp_codigos (
  codigo_hash TEXT PRIMARY KEY,
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES mcp_clientes (client_id) ON DELETE CASCADE,
  redirect_uri TEXT NOT NULL,
  desafio TEXT NOT NULL,
  expira_em TIMESTAMPTZ NOT NULL,
  usado_em TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS mcp_tokens (
  id BIGSERIAL PRIMARY KEY,
  assistente_id TEXT NOT NULL REFERENCES assistentes (id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES mcp_clientes (client_id) ON DELETE CASCADE,
  rotulo TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expira_em TIMESTAMPTZ NOT NULL,
  refresh_hash TEXT NOT NULL UNIQUE,
  refresh_expira_em TIMESTAMPTZ NOT NULL,
  revogado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  usado_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS mcp_tokens_assistente ON mcp_tokens (assistente_id) WHERE revogado_em IS NULL;
