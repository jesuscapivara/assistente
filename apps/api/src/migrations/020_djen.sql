-- Publicações do DJEN já vistas (publicacoes.ts; perfil advogado, 29/11/2026). Fica no processo do
-- dono porque é dado dele (o que já foi avisado no grupo). O hash é o da API do Comunica PJe; o id
-- também é guardado porque o cancelamento pode trazer o mesmo id com outro hash.
-- avisada: o dono já soube (aviso, resumo de início ou o comando "publicações"); só então o
-- cancelamento vira aviso. A janela é de dias: linhas com mais de 60 dias são apagadas.
CREATE TABLE IF NOT EXISTS djen_vistas (
  hash TEXT PRIMARY KEY,
  item_id BIGINT,
  oab TEXT NOT NULL,
  processo TEXT,
  tribunal TEXT,
  disponibilizada TEXT,
  avisada BOOLEAN NOT NULL DEFAULT FALSE,
  cancelada_avisada BOOLEAN NOT NULL DEFAULT FALSE,
  vista_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS djen_vistas_item ON djen_vistas (item_id);
