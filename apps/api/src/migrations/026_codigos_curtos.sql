-- Códigos curtos que o dono digita (pedido do Lucas, 10/12/2026): o "ok P213" crescia sem fim, e com o
-- Duo cada comando ainda leva a letra. Rascunho e compromisso ganham um `codigo`, o menor número livre,
-- e o `id` continua sendo a chave de tudo por dentro.
--
-- Livre é o número que nenhum item "vivo" usa. Vivo: ainda espera o dono (rascunho aguardando,
-- compromisso sugerido ou confirmado) ou foi criado ou decidido há menos de 24 h. As 24 h de
-- quarentena fazem um "ok 5" atrasado, respondendo a um aviso de ontem, cair no #5 de ontem (que
-- responde "já decidido") e não num #5 novo, de outra pessoa.
ALTER TABLE rascunhos ADD COLUMN IF NOT EXISTS codigo INT;
ALTER TABLE compromissos ADD COLUMN IF NOT EXISTS codigo INT;
CREATE INDEX IF NOT EXISTS rascunhos_codigo ON rascunhos (codigo);
CREATE INDEX IF NOT EXISTS compromissos_codigo ON compromissos (codigo);

-- Os que estão vivos hoje ganham 1, 2, 3… na ordem em que nasceram; os antigos ficam sem código.
UPDATE rascunhos r SET codigo = n.n
FROM (SELECT id, row_number() OVER (ORDER BY id)::int AS n FROM rascunhos
      WHERE status = 'aguardando' OR COALESCE(decidido_em, criado_em) > now() - interval '24 hours') n
WHERE r.id = n.id AND r.codigo IS NULL;
UPDATE compromissos k SET codigo = n.n
FROM (SELECT id, row_number() OVER (ORDER BY id)::int AS n FROM compromissos
      WHERE status IN ('sugerido', 'confirmado') OR COALESCE(decidido_em, criado_em) > now() - interval '24 hours') n
WHERE k.id = n.id AND k.codigo IS NULL;

-- A busca vai até (vivos + 1): sempre há um número livre aí dentro.
-- No gatilho, e não no código do Teo: há INSERT em mais de um lugar (repo, MCP, proativo), e todos
-- passam a ganhar código sem mudar. A trava por tabela vale até o fim da transação; como cada
-- consulta da função enxerga o que já foi gravado (READ COMMITTED), dois rascunhos ao mesmo tempo
-- nunca pegam o mesmo número.
CREATE OR REPLACE FUNCTION teo_codigo_curto() RETURNS trigger AS $$
BEGIN
  IF NEW.codigo IS NOT NULL THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('codigo_curto:' || TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME));
  IF TG_TABLE_NAME = 'rascunhos' THEN
    SELECT min(n) INTO NEW.codigo FROM generate_series(1, (SELECT count(*)::int + 1 FROM rascunhos r
      WHERE r.codigo IS NOT NULL AND (r.status = 'aguardando' OR COALESCE(r.decidido_em, r.criado_em) > now() - interval '24 hours'))) n
    WHERE NOT EXISTS (
      SELECT 1 FROM rascunhos r WHERE r.codigo = n
        AND (r.status = 'aguardando' OR COALESCE(r.decidido_em, r.criado_em) > now() - interval '24 hours'));
  ELSE
    SELECT min(n) INTO NEW.codigo FROM generate_series(1, (SELECT count(*)::int + 1 FROM compromissos k
      WHERE k.codigo IS NOT NULL AND (k.status IN ('sugerido', 'confirmado') OR COALESCE(k.decidido_em, k.criado_em) > now() - interval '24 hours'))) n
    WHERE NOT EXISTS (
      SELECT 1 FROM compromissos k WHERE k.codigo = n
        AND (k.status IN ('sugerido', 'confirmado') OR COALESCE(k.decidido_em, k.criado_em) > now() - interval '24 hours'));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS rascunhos_codigo_curto ON rascunhos;
CREATE TRIGGER rascunhos_codigo_curto BEFORE INSERT ON rascunhos FOR EACH ROW EXECUTE FUNCTION teo_codigo_curto();
DROP TRIGGER IF EXISTS compromissos_codigo_curto ON compromissos;
CREATE TRIGGER compromissos_codigo_curto BEFORE INSERT ON compromissos FOR EACH ROW EXECUTE FUNCTION teo_codigo_curto();
