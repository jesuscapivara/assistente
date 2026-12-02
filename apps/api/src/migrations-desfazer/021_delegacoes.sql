-- Desfaz 021_delegacoes.sql (conversa delegada). Roda por desfazerMigracao (db.ts), que também
-- tira a linha de `migracoes`: a próxima subida aplica a 021 de novo, se ela ainda estiver na pasta.
ALTER TABLE rascunhos DROP COLUMN IF EXISTS delegacao_id;
DROP TABLE IF EXISTS delegacao_decisoes;
DROP TABLE IF EXISTS delegacao_memoria;
DROP TABLE IF EXISTS delegacoes;
