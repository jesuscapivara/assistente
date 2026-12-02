-- Conversa delegada (modo autônomo, pedido do Lucas em 01/12/2026): o dono entrega uma conversa
-- (grupo ou contato) ao Teo com uma missão, e o Teo acompanha tudo o que chega ali. Cada assistente
-- tem o próprio schema (a_<id>), então estas tabelas já nascem isoladas por usuário.
-- Para desfazer: migrations-desfazer/021_delegacoes.sql (desfazerMigracao em db.ts).
CREATE TABLE IF NOT EXISTS delegacoes (
  id            SERIAL PRIMARY KEY,
  chat_jid      TEXT NOT NULL REFERENCES contatos(jid) ON DELETE CASCADE,
  -- O que fazer, o tom e o que nunca fazer. Só o dono muda, pelo canal dele ou pelo MCP.
  missao        TEXT NOT NULL,
  -- observar: só avisa; rascunho: prepara e o dono aprova; autonomo: responde sozinho e pergunta na dúvida.
  nivel         TEXT NOT NULL DEFAULT 'rascunho' CHECK (nivel IN ('observar', 'rascunho', 'autonomo')),
  -- Quem o Teo atende na conversa (nome ou número, como o dono escreveu). Vazio: todos.
  pessoas       TEXT[] NOT NULL DEFAULT '{}',
  -- Janela de atuação no fuso do dono: [hora_inicio, hora_fim). Fora dela o Teo espera.
  hora_inicio   SMALLINT NOT NULL DEFAULT 8 CHECK (hora_inicio BETWEEN 0 AND 23),
  hora_fim      SMALLINT NOT NULL DEFAULT 20 CHECK (hora_fim BETWEEN 1 AND 24 AND hora_fim > hora_inicio),
  max_hora      INT NOT NULL DEFAULT 4 CHECK (max_hora BETWEEN 1 AND 30),
  max_dia       INT NOT NULL DEFAULT 20 CHECK (max_dia BETWEEN 1 AND 200),
  -- Sem data: sem prazo.
  valida_ate    TIMESTAMPTZ,
  pausada       BOOLEAN NOT NULL DEFAULT FALSE,
  encerrada_em  TIMESTAMPTZ,
  -- Até onde o Teo já leu a conversa: o que veio antes da delegação não vira ação.
  lido_ate      TIMESTAMPTZ NOT NULL DEFAULT now(),
  criada_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizada_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Uma delegação viva por conversa.
CREATE UNIQUE INDEX IF NOT EXISTS delegacoes_uma_por_conversa ON delegacoes (chat_jid) WHERE encerrada_em IS NULL;

-- Memória da missão (lista, checklist, pendências). Cada mudança é uma versão: o dono vê, edita e
-- desfaz a última mudança do Teo.
CREATE TABLE IF NOT EXISTS delegacao_memoria (
  id            SERIAL PRIMARY KEY,
  delegacao_id  INT NOT NULL REFERENCES delegacoes(id) ON DELETE CASCADE,
  conteudo      TEXT NOT NULL,
  autor         TEXT NOT NULL CHECK (autor IN ('teo', 'dono')),
  decisao_id    INT,
  criada_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS delegacao_memoria_delegacao ON delegacao_memoria (delegacao_id, id DESC);

-- O registro de cada decisão: o que chegou, o que o Teo fez, por quê e quanto custou.
CREATE TABLE IF NOT EXISTS delegacao_decisoes (
  id                SERIAL PRIMARY KEY,
  delegacao_id      INT NOT NULL REFERENCES delegacoes(id) ON DELETE CASCADE,
  mensagens         TEXT[] NOT NULL DEFAULT '{}',
  gatilho           TEXT NOT NULL DEFAULT '',
  entendi           TEXT NOT NULL DEFAULT '',
  acao              TEXT NOT NULL CHECK (acao IN ('responder', 'memoria', 'perguntar', 'nada', 'observar', 'erro')),
  duvida            TEXT NOT NULL DEFAULT '',
  motivo            TEXT NOT NULL DEFAULT '',
  resposta          TEXT,
  rascunho_id       INT,
  enviado           BOOLEAN NOT NULL DEFAULT FALSE,
  -- Na dúvida, a memória nova só vale quando o dono aprova a resposta (ok N).
  memoria_proposta  TEXT,
  memoria_aplicada  BOOLEAN NOT NULL DEFAULT FALSE,
  custo_usd         NUMERIC(12, 6) NOT NULL DEFAULT 0,
  criada_em         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS delegacao_decisoes_delegacao ON delegacao_decisoes (delegacao_id, criada_em DESC);

-- O rascunho que nasceu de uma delegação: só ele pode sair pelo envio delegado (reservarEnvio).
ALTER TABLE rascunhos ADD COLUMN IF NOT EXISTS delegacao_id INT REFERENCES delegacoes(id) ON DELETE SET NULL;
