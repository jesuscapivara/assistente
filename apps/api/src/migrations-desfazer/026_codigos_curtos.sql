DROP TRIGGER IF EXISTS rascunhos_codigo_curto ON rascunhos;
DROP TRIGGER IF EXISTS compromissos_codigo_curto ON compromissos;
DROP FUNCTION IF EXISTS teo_codigo_curto();
DROP INDEX IF EXISTS rascunhos_codigo;
DROP INDEX IF EXISTS compromissos_codigo;
ALTER TABLE rascunhos DROP COLUMN IF EXISTS codigo;
ALTER TABLE compromissos DROP COLUMN IF EXISTS codigo;
