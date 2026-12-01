-- Medição própria do site (lançamento, 30/11/2026): de onde vêm as visitas e quantas viram cadastro e
-- assinatura, sem cookie de terceiros. O visitante é um número aleatório guardado no navegador (não
-- identifica a pessoa); a conta só entra no evento "cadastro", que já é de quem criou a conta.
CREATE TABLE IF NOT EXISTS medicao (
  id          BIGSERIAL PRIMARY KEY,
  visitante   TEXT NOT NULL,
  evento      TEXT NOT NULL,
  caminho     TEXT,
  origem      TEXT,
  meio        TEXT,
  campanha    TEXT,
  conteudo    TEXT,
  referencia  TEXT,
  usuario_id  TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS medicao_criado_em ON medicao (criado_em);
CREATE INDEX IF NOT EXISTS medicao_visitante ON medicao (visitante, criado_em);
CREATE INDEX IF NOT EXISTS medicao_usuario ON medicao (usuario_id) WHERE usuario_id IS NOT NULL;
