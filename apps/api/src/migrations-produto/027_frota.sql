-- Frota de números do Teo (Lucas, 29/11/2026): cada cliente tem o grupo "🤖 Teo" no WhatsApp dele,
-- com um número da frota dentro. O número do Teo escreve no grupo e a pessoa recebe notificação
-- (o WhatsApp não notifica mensagem da própria conta). Vários números, cada um com poucos
-- clientes: um bloqueio atinge poucos e os grupos passam para outro número (frota.ts).
CREATE TABLE IF NOT EXISTS frota (
  id            TEXT PRIMARY KEY,
  instancia     TEXT NOT NULL UNIQUE,
  -- token da instância na Evolution, cifrado (cofre.ts)
  token         TEXT NOT NULL,
  numero        TEXT,
  apelido       TEXT NOT NULL DEFAULT '',
  estado        TEXT NOT NULL DEFAULT 'novo' CHECK (estado IN ('novo', 'pareando', 'conectado', 'caiu', 'aposentado')),
  -- quantos clientes cabem depois do aquecimento
  capacidade    INTEGER NOT NULL DEFAULT 35 CHECK (capacidade BETWEEN 1 AND 200),
  conectado_em  TIMESTAMPTZ,
  caiu_em       TIMESTAMPTZ,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS frota_id TEXT REFERENCES frota (id) ON DELETE SET NULL;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_teo TEXT;
-- Última falha ao montar o grupo (e quando), para tentar de novo com calma e mostrar no admin.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_erro TEXT;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS grupo_tentado_em TIMESTAMPTZ;

-- Cada mensagem que um número da frota mandou: tetos por número e por pessoa.
CREATE TABLE IF NOT EXISTS frota_envios (
  id            BIGSERIAL PRIMARY KEY,
  frota_id      TEXT NOT NULL REFERENCES frota (id) ON DELETE CASCADE,
  assistente_id TEXT,
  enviado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS frota_envios_numero ON frota_envios (frota_id, enviado_em);
CREATE INDEX IF NOT EXISTS frota_envios_pessoa ON frota_envios (assistente_id, enviado_em);
