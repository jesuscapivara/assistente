-- O que cada conexão de agente pode fazer (pesquisa de mercado, oportunidade 7): ler,
-- rascunhar (também muda o que o Teo guarda) ou enviar. A pessoa escolhe ao autorizar.
-- As conexões que já existiam continuam podendo tudo, como antes.
ALTER TABLE mcp_codigos ADD COLUMN IF NOT EXISTS permissao TEXT NOT NULL DEFAULT 'enviar'
  CHECK (permissao IN ('ler', 'rascunhar', 'enviar'));
ALTER TABLE mcp_tokens ADD COLUMN IF NOT EXISTS permissao TEXT NOT NULL DEFAULT 'enviar'
  CHECK (permissao IN ('ler', 'rascunhar', 'enviar'));
